# BaatCheat - Omegle Clone Backend

A real-time video chat application backend built with Go, WebSockets, and WebRTC signaling support.

## 🚀 Quick Start

```bash
# Clone and setup
git clone <your-repo>
cd omegle-clone

# Run the server
go run cmd/main.go

# Server will start on http://localhost:8080
```

## 📋 Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [API Documentation](#api-documentation)
- [WebSocket Messages](#websocket-messages)
- [Development Setup](#development-setup)
- [Deployment](#deployment)
- [Project Structure](#project-structure)

## ✨ Features

- **Real-time Text Chat** - Instant messaging between matched users
- **Video Chat Support** - WebRTC signaling for peer-to-peer video calls
- **Smart Matching** - Avoids matching with recent partners
- **Auto-reconnection** - Handles disconnections gracefully
- **CORS Support** - Ready for Next.js/React frontends
- **Statistics API** - Real-time server metrics
- **Scalable Architecture** - Concurrent connection handling

## 🏗️ Architecture

### Core Components

1. **WebSocket Hub** - Central message routing and client management
2. **MatchMaker** - User matching logic with recent partner avoidance
3. **Client Manager** - Individual user connection handling
4. **Message Router** - WebSocket message type handling

### Data Flow

```
Client → WebSocket → Hub → MatchMaker → Partner Client
                     ↓
              Message Routing
                     ↓
              WebRTC Signaling
```

## 📡 API Documentation

### HTTP Endpoints

#### Health Check
```http
GET /health
```

**Response:**
```json
{
  "status": "running",
  "message": "Server is running!"
}
```

#### Server Statistics
```http
GET /api/stats
```

**Response:**
```json
{
  "total_clients": 5,
  "waiting_clients": 2,
  "active_pairs": 1,
  "server_status": "running"
}
```

#### WebSocket Connection
```http
WS /ws
```

Upgrades HTTP connection to WebSocket for real-time communication.

## 🔄 WebSocket Messages

### Client to Server

#### Find Match
```json
{
  "type": "find_match",
  "data": {
    "username": "string"
  }
}
```

#### Send Text Message
```json
{
  "type": "text_message", 
  "data": {
    "message": "string"
  }
}
```

#### Request Next Chat
```json
{
  "type": "next_chat"
}
```

#### WebRTC Signaling
```json
{
  "type": "rtc_offer",
  "data": {
    // WebRTC offer object
    "type": "offer",
    "sdp": "..."
  }
}

{
  "type": "rtc_answer", 
  "data": {
    // WebRTC answer object
    "type": "answer", 
    "sdp": "..."
  }
}

{
  "type": "ice_candidate",
  "data": {
    // ICE candidate object
    "candidate": "...",
    "sdpMid": "...",
    "sdpMLineIndex": 0
  }
}
```

### Server to Client

#### Match Found
```json
{
  "type": "match_found",
  "data": {
    "partner": {
      "ID": "uuid-string",
      "Username": "string"
    }
  }
}
```

#### Waiting for Match
```json
{
  "type": "waiting",
  "data": {
    "status": "waiting"
  }
}
```

#### Received Message
```json
{
  "type": "text_message",
  "data": {
    "message": "string"
  },
  "from": "sender_id"
}
```

#### Partner Disconnected
```json
{
  "type": "partner_left"
}
```

#### WebRTC Signaling (forwarded)
```json
{
  "type": "rtc_offer|rtc_answer|ice_candidate",
  "data": {
    // WebRTC data
  },
  "from": "partner_id"
}
```

## 💻 Development Setup

### Prerequisites

- **Go 1.19+**
- **Git**

### Installation

1. **Clone Repository**
```bash
git clone <repository-url>
cd omegle-clone
```

2. **Install Dependencies**
```bash
go mod download
```

3. **Run Development Server**
```bash
go run cmd/main.go
```

4. **Test WebSocket Connection**
```bash
# Open browser to http://localhost:8080/video
# Or use the test clients included in the project
```

### Development Commands

```bash
# Run server
go run cmd/main.go

# Build binary
go build -o server cmd/main.go

# Run tests
go test ./...

# Format code
go fmt ./...

# Check for issues
go vet ./...

# Update dependencies
go mod tidy
```

### Environment Variables

```bash
# Optional - defaults shown
PORT=8080                    # Server port
LOG_LEVEL=info              # Logging level
CORS_ORIGINS=*              # Allowed CORS origins
```

## 🚀 Deployment

### Docker Deployment

1. **Create Dockerfile**
```dockerfile
FROM golang:1.19-alpine AS builder
WORKDIR /app
COPY . .
RUN go mod download
RUN go build -o server cmd/main.go

FROM alpine:latest
RUN apk --no-cache add ca-certificates
WORKDIR /root/
COPY --from=builder /app/server .
EXPOSE 8080
CMD ["./server"]
```

2. **Build and Run**
```bash
docker build -t omegle-clone .
docker run -p 8080:8080 omegle-clone
```

### Production Deployment

1. **Build Binary**
```bash
CGO_ENABLED=0 GOOS=linux go build -o server cmd/main.go
```

2. **Setup Reverse Proxy (Nginx)**
```nginx
upstream omegle_backend {
    server localhost:8080;
}

server {
    listen 80;
    server_name yourdomain.com;

    location /ws {
        proxy_pass http://omegle_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location / {
        proxy_pass http://omegle_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

3. **SSL Setup (Let's Encrypt)**
```bash
sudo certbot --nginx -d yourdomain.com
```

### Scaling Considerations

- **Load Balancing**: Use sticky sessions for WebSocket connections
- **Redis Integration**: For multi-instance user state management
- **Database**: Add PostgreSQL for user history and analytics
- **Monitoring**: Add Prometheus metrics and health checks

## 📁 Project Structure

```
omegle-clone/
├── cmd/
│   └── main.go                 # Server entry point
├── internal/
│   ├── match/
│   │   └── matcher.go          # Matching logic
│   ├── models/
│   │   └── user.go             # User data structures
│   └── websocket/
│       ├── client.go           # Client connection handling
│       ├── handler.go          # WebSocket upgrade handler
│       ├── hub.go              # Central message hub
│       └── message.go          # Message type definitions
├── docs/                       # Documentation files
├── test_client.html           # Simple test client
├── video_chat_client.html     # Full-featured test client
├── go.mod                     # Go module file
├── go.sum                     # Go dependencies
└── README.md                  # This file
```

### Key Files Explained

- **`cmd/main.go`**: HTTP server setup, routing, CORS configuration
- **`internal/websocket/hub.go`**: Core business logic, message routing
- **`internal/match/matcher.go`**: User matching algorithms
- **`internal/websocket/client.go`**: Individual client connection management
- **`internal/websocket/message.go`**: WebSocket message type definitions

## 🔧 Configuration

### Matching Algorithm

The matching system includes:

- **FIFO Queue**: First-come, first-served matching
- **Recent Partner Avoidance**: Prevents matching with last 3 partners
- **Auto-reconnection**: Handles partner disconnections gracefully

Configuration in `internal/match/matcher.go`:
```go
const recentUserCount int = 3  // Number of recent partners to avoid
```

### WebRTC Configuration

STUN servers for NAT traversal (configured in frontend):
```javascript
{
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
}
```

## 🐛 Troubleshooting

### Common Issues

1. **WebSocket Connection Failed**
   - Check CORS settings in `cmd/main.go`
   - Verify WebSocket URL (ws:// vs wss://)
   - Ensure port 8080 is accessible

2. **Video Call Not Working**
   - Verify STUN server connectivity
   - Check browser camera/microphone permissions
   - Ensure HTTPS for production (required for getUserMedia)

3. **Matching Not Working**
   - Check server logs for matching algorithm issues
   - Verify username is being sent correctly
   - Ensure both clients are connected

### Debug Mode

Enable verbose logging:
```bash
LOG_LEVEL=debug go run cmd/main.go
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Gorilla WebSocket](https://github.com/gorilla/websocket) for WebSocket implementation
- [Google UUID](https://github.com/google/uuid) for unique client IDs
- WebRTC specifications for video chat standards

---

**Made with ❤️ by [Your Name]**

For questions or support, please open an issue on GitHub.