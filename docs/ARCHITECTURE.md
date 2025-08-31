# Architecture Documentation

Comprehensive overview of the BaatCheat backend system architecture and design decisions.

## 🏗️ System Overview

BaatCheat is a real-time video chat application built using a microservices-inspired architecture with Go. The system handles WebSocket connections, user matching, and WebRTC signaling.

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Load Balancer │    │   Go Backend    │
│   (Next.js)     │◄──►│   (Nginx)       │◄──►│   (WebSocket)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                                        │
                                               ┌─────────────────┐
                                               │   MatchMaker    │
                                               │   (In-Memory)   │
                                               └─────────────────┘
```

## 🔧 Core Components

### 1. HTTP Server (`cmd/main.go`)

**Responsibilities:**
- HTTP server setup and routing
- WebSocket upgrade handling
- CORS middleware
- Static file serving
- Health and stats endpoints

**Key Features:**
- Graceful shutdown handling
- CORS support for development
- Static file serving for test clients

### 2. WebSocket Hub (`internal/websocket/hub.go`)

**Responsibilities:**
- Central message routing
- Client lifecycle management
- Message type dispatching
- Partner communication coordination

**Architecture:**
```go
type Hub struct {
    clients       map[string]*Client  // Connected clients
    register      chan *Client        // Client registration
    unregister    chan *Client        // Client deregistration
    HandleMessage chan MessageWithClient // Message processing
    matchMaker    *match.MatchMaker   // Matching logic
}
```

**Message Flow:**
1. Receive message from client
2. Route to appropriate handler
3. Process business logic
4. Forward to partner if needed
5. Send response to originating client

### 3. Client Manager (`internal/websocket/client.go`)

**Responsibilities:**
- Individual client connection handling
- Message reading/writing
- Connection lifecycle management
- WebSocket protocol handling

**Architecture:**
```go
type Client struct {
    ID   string              // Unique client identifier
    User models.User        // User information
    Conn *websocket.Conn    // WebSocket connection
    Send chan WebSocketMessage // Outbound message queue
    Hub  *Hub               // Reference to hub
}
```

**Goroutine Model:**
- **Reader Goroutine**: Reads messages from WebSocket
- **Writer Goroutine**: Writes messages to WebSocket
- **Main Goroutine**: Handles hub communication

### 4. Match Maker (`internal/match/matcher.go`)

**Responsibilities:**
- User matching algorithms
- Queue management
- Recent partner tracking
- Pair lifecycle management

**Architecture:**
```go
type MatchMaker struct {
    waitingQueue   []User               // Users waiting for match
    activePairs    map[string]User      // Currently matched pairs
    recentPartners map[string][]string  // Recent partner history
    mutex          sync.RWMutex         // Thread safety
}
```

**Matching Algorithm:**
1. Check if user can match (not recently matched)
2. Find first available partner in queue
3. Remove both users from queue
4. Add to active pairs
5. Notify both users of match

### 5. Message System (`internal/websocket/message.go`)

**Responsibilities:**
- Message type definitions
- Data structure definitions
- Message routing constants

**Message Types:**
- **Matching**: `FIND_MATCH`, `MATCH_FOUND`, `WAITING`
- **Chat**: `TEXT_MESSAGE`, `TYPING`
- **WebRTC**: `RTC_OFFER`, `RTC_ANSWER`, `ICE_CANDIDATE`
- **Actions**: `NEXT_CHAT`, `DISCONNECT`, `PARTNER_LEFT`

## 🔀 Data Flow Architecture

### User Connection Flow

```
User Opens Page → WebSocket Connect → Hub Registration → Ready for Matching
                                           ↓
                                    Client{ID, Conn, Send}
```

### Matching Flow

```
User Requests Match → MatchMaker.FindMatch() → Check Recent Partners
                                    ↓
                            Available Partner? 
                                    ↓
                        Yes: Create Pair + Notify Both
                        No: Add to Queue + Send Waiting
```

### Message Flow

```
Client Message → Hub.HandleMessage → Route by Type → Business Logic → Forward to Partner
                                                           ↓
                                                   Update State → Send Response
```

### Video Call Flow

```
User 1 Initiates → Creates RTC Offer → Send via WebSocket → Hub Routes → User 2 Receives
                                                                            ↓
User 2 Responds ← Hub Routes ← Send via WebSocket ← Creates RTC Answer ← User 2
                                                                            ↓
ICE Candidates Exchange ← → Hub Routes ← → Direct P2P Connection Established
```

## 🔐 Concurrency & Thread Safety

### Goroutine Architecture

**Hub Goroutine:**
- Single goroutine handles all hub operations
- Prevents race conditions on shared state
- Uses channels for communication

**Client Goroutines:**
- Each client spawns 2 goroutines (read/write)
- Reader sends to hub via channels
- Writer receives from hub via channels

**MatchMaker Thread Safety:**
- Uses `sync.RWMutex` for concurrent access
- Read locks for queries
- Write locks for modifications

### Channel Usage

```go
// Hub channels
register      chan *Client          // Thread-safe client registration
unregister    chan *Client          // Thread-safe client deregistration  
HandleMessage chan MessageWithClient // Thread-safe message processing

// Client channels
Send chan WebSocketMessage          // Buffered channel for outbound messages
```

### Race Condition Prevention

1. **Single Hub Goroutine**: All hub state changes in one thread
2. **Channel Communication**: Thread-safe message passing
3. **Mutex Protection**: MatchMaker uses RWMutex
4. **No Shared State**: Clients don't directly share data

## 📊 Memory Management

### Connection Management

```go
// Client cleanup on disconnect
defer func() {
    h.unregister <- client
    client.Conn.Close()
}()
```

### Memory Usage Patterns

- **Clients Map**: O(n) where n = concurrent users
- **Waiting Queue**: O(m) where m = users waiting
- **Active Pairs**: O(p) where p = active conversations
- **Recent Partners**: O(n * 3) limited recent history

### Garbage Collection Considerations

- Client cleanup removes all references
- Closed channels trigger GC cleanup  
- No memory leaks in normal operation
- Recent partners history is bounded

## 🚀 Performance Characteristics

### Scaling Limits

**Single Instance:**
- **Concurrent Connections**: ~10,000 (limited by file descriptors)
- **Messages Per Second**: ~100,000 (limited by CPU)
- **Memory Usage**: ~10MB per 1,000 connections
- **Matching Speed**: O(n) where n = waiting queue size

**Bottlenecks:**
1. **Single Hub Goroutine**: All messages processed sequentially
2. **Memory Usage**: Grows linearly with connections
3. **Matching Algorithm**: Linear search through waiting queue

### Optimization Opportunities

1. **Hub Sharding**: Multiple hubs for different user segments
2. **Matching Optimization**: Binary search or hash-based matching
3. **Connection Pooling**: Reuse connections where possible
4. **Message Batching**: Batch multiple messages for efficiency

## 🔄 State Management

### Client States

```
Disconnected → Connected → Waiting → Matched → Chatting → Next/Disconnect
                   ↓            ↓         ↓
                Hub.clients  Queue   ActivePairs
```

### State Transitions

1. **Connect**: `Disconnected → Connected`
2. **Find Match**: `Connected → Waiting`
3. **Match Found**: `Waiting → Matched`
4. **Start Chat**: `Matched → Chatting`
5. **Next Chat**: `Chatting → Waiting`
6. **Disconnect**: `Any State → Disconnected`

### State Persistence

- **In-Memory Only**: No database persistence
- **Connection Loss**: State is lost on disconnect
- **Restart Recovery**: Not implemented (users must reconnect)

## 🔒 Security Considerations

### Current Security

- **Origin Validation**: Currently allows all origins (development)
- **Input Validation**: Basic JSON parsing validation
- **No Authentication**: Anonymous users only
- **No Rate Limiting**: Unlimited message frequency

### Production Security Needs

1. **Origin Restrictions**: Limit CORS origins
2. **Rate Limiting**: Prevent message spam
3. **Input Sanitization**: Validate all user input
4. **Connection Limits**: Prevent resource exhaustion
5. **Logging**: Security event logging

### WebRTC Security

- **Signaling Only**: Backend doesn't handle media
- **STUN Servers**: Uses public Google STUN servers
- **P2P Connection**: Direct user-to-user connection
- **No Media Storage**: No server-side recording

## 📈 Monitoring & Observability

### Built-in Monitoring

```go
// Statistics endpoint
type Stats struct {
    TotalClients   int `json:"total_clients"`
    WaitingClients int `json:"waiting_clients"`
    ActivePairs    int `json:"active_pairs"`
    ServerStatus   string `json:"server_status"`
}
```

### Logging Levels

- **Connection Events**: User connect/disconnect
- **Matching Events**: Successful matches
- **Error Events**: WebSocket errors, invalid messages
- **WebRTC Events**: Signaling message routing

### Health Checks

- **HTTP Health**: `/health` endpoint
- **WebSocket Health**: Connection establishment test
- **MatchMaker Health**: Queue status monitoring

## 🔧 Configuration Management

### Runtime Configuration

```go
// Environment variables (future implementation)
type Config struct {
    Port            string `env:"PORT" default:"8080"`
    LogLevel        string `env:"LOG_LEVEL" default:"info"`
    CORSOrigins     string `env:"CORS_ORIGINS" default:"*"`
    MaxConnections  int    `env:"MAX_CONNECTIONS" default:"10000"`
    RecentPartners  int    `env:"RECENT_PARTNERS" default:"3"`
}
```

### Feature Flags

Currently hardcoded, future implementation:
- Recent partner count
- Message size limits
- Connection timeouts
- Matching algorithm selection

## 🔄 Error Handling Strategy

### Error Categories

1. **Connection Errors**: WebSocket disconnect, network issues
2. **Protocol Errors**: Invalid message format, unknown message type
3. **Business Logic Errors**: No partner available, invalid state
4. **System Errors**: Resource exhaustion, internal failures

### Error Recovery

- **Graceful Degradation**: Continue serving other users
- **Automatic Cleanup**: Remove failed connections
- **Partner Notification**: Notify partner of disconnection
- **Queue Recovery**: Return partner to matching queue

### Error Logging

```go
log.Printf("Error reading message from %s: %v", client.ID, err)
log.Printf("Failed to send message to client %s", client.ID)
log.Printf("Partner client %s not found", partner.ID)
```

## 🚀 Future Architecture Considerations

### Horizontal Scaling

1. **Load Balancer**: Sticky session support for WebSocket
2. **Redis**: Shared state across instances
3. **Message Queue**: Async message processing
4. **Database**: User persistence and analytics

### Microservices Split

1. **API Gateway**: HTTP endpoints and load balancing
2. **WebSocket Service**: Real-time communication
3. **Matching Service**: User matching logic
4. **Analytics Service**: Usage statistics and monitoring

### Enhanced Features

1. **User Authentication**: Login/registration system
2. **Chat History**: Message persistence
3. **User Preferences**: Language, age filters
4. **Moderation**: Content filtering and reporting
5. **Analytics**: Detailed usage metrics

## 📋 Design Decisions

### Why Go?

- **Concurrency**: Excellent goroutine support
- **Performance**: Fast compilation and execution
- **Simplicity**: Easy to read and maintain
- **Standard Library**: Good WebSocket support via Gorilla

### Why WebSocket?

- **Real-time**: Instant message delivery
- **Bidirectional**: Full duplex communication
- **Low Overhead**: Minimal protocol overhead
- **Browser Support**: Universal browser compatibility

### Why In-Memory State?

- **Simplicity**: No external dependencies
- **Performance**: Fastest possible access
- **Development Speed**: Quick prototyping
- **Single Instance**: Suitable for current scale

### Why Hub Pattern?

- **Centralization**: Single point of message routing
- **Thread Safety**: Serialized access to shared state
- **Simplicity**: Easy to reason about message flow
- **Debugging**: Central logging point

## 🔍 Performance Profiling

### Go Profiling Integration

```go
import _ "net/http/pprof"

// Add to main.go for development
go func() {
    log.Println(http.ListenAndServe("localhost:6060", nil))
}()
```

### Key Metrics to Monitor

- **Goroutine Count**: Memory leaks detection
- **Memory Usage**: Heap and stack analysis
- **CPU Usage**: Hotspot identification
- **Network I/O**: Bandwidth utilization
- **Message Latency**: Real-time performance

This architecture provides a solid foundation for a real-time chat application with room for future enhancements and scaling.