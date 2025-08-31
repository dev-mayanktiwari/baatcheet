# API Documentation

Complete reference for all backend endpoints and WebSocket messages.

## 🌐 HTTP Endpoints

### Base URL
```
http://localhost:8080  # Development
https://yourdomain.com  # Production
```

### Health Check

**Endpoint:** `GET /health`

**Description:** Check if the server is running and healthy.

**Headers:**
```
Content-Type: application/json
```

**Response:**
```json
{
  "status": "running",
  "message": "Server is running!"
}
```

**Example:**
```bash
curl -X GET http://localhost:8080/health
```

### Server Statistics

**Endpoint:** `GET /api/stats`

**Description:** Get real-time server statistics including active users and connections.

**Headers:**
```
Content-Type: application/json
```

**Response:**
```json
{
  "total_clients": 12,
  "waiting_clients": 3,
  "active_pairs": 4,
  "server_status": "running"
}
```

**Fields:**
- `total_clients`: Total connected users
- `waiting_clients`: Users waiting for a match
- `active_pairs`: Number of active chat pairs
- `server_status`: Server health status

**Example:**
```bash
curl -X GET http://localhost:8080/api/stats
```

### WebSocket Connection

**Endpoint:** `WS /ws`

**Description:** Establish WebSocket connection for real-time communication.

**Connection:**
```javascript
const ws = new WebSocket('ws://localhost:8080/ws');

ws.onopen = function() {
    console.log('Connected to server');
};

ws.onmessage = function(event) {
    const message = JSON.parse(event.data);
    console.log('Received:', message);
};
```

## 🔄 WebSocket Messages

All WebSocket messages follow this structure:

```json
{
  "type": "message_type",
  "data": { /* message data */ },
  "from": "sender_id",  // Optional, added by server
  "to": "receiver_id"   // Optional, for future use
}
```

### Client → Server Messages

#### 1. Find Match

**Type:** `find_match`

**Description:** Request to find a chat partner.

**Request:**
```json
{
  "type": "find_match",
  "data": {
    "username": "john_doe"
  }
}
```

**Data Fields:**
- `username` (string, required): User's display name

**Example:**
```javascript
ws.send(JSON.stringify({
  type: 'find_match',
  data: { username: 'john_doe' }
}));
```

#### 2. Send Text Message

**Type:** `text_message`

**Description:** Send a text message to matched partner.

**Request:**
```json
{
  "type": "text_message",
  "data": {
    "message": "Hello, how are you?"
  }
}
```

**Data Fields:**
- `message` (string, required): Text message content

**Example:**
```javascript
ws.send(JSON.stringify({
  type: 'text_message',
  data: { message: 'Hello, how are you?' }
}));
```

#### 3. Request Next Chat

**Type:** `next_chat`

**Description:** End current chat and find a new partner.

**Request:**
```json
{
  "type": "next_chat"
}
```

**Example:**
```javascript
ws.send(JSON.stringify({
  type: 'next_chat'
}));
```

#### 4. WebRTC Offer

**Type:** `rtc_offer`

**Description:** Send WebRTC offer to initiate video call.

**Request:**
```json
{
  "type": "rtc_offer",
  "data": {
    "type": "offer",
    "sdp": "v=0\r\no=- 4611731400430051336 2 IN IP4 127.0.0.1\r\n..."
  }
}
```

**Data Fields:**
- WebRTC offer object as created by `createOffer()`

#### 5. WebRTC Answer

**Type:** `rtc_answer`

**Description:** Send WebRTC answer to respond to video call.

**Request:**
```json
{
  "type": "rtc_answer",
  "data": {
    "type": "answer",
    "sdp": "v=0\r\no=- 4611731400430051337 2 IN IP4 127.0.0.1\r\n..."
  }
}
```

**Data Fields:**
- WebRTC answer object as created by `createAnswer()`

#### 6. ICE Candidate

**Type:** `ice_candidate`

**Description:** Send ICE candidate for WebRTC connection establishment.

**Request:**
```json
{
  "type": "ice_candidate",
  "data": {
    "candidate": "candidate:842163049 1 udp 1677721855 192.168.1.100 54400 typ srflx raddr 192.168.1.100 rport 54400 generation 0 ufrag XXXX network-cost 999",
    "sdpMLineIndex": 0,
    "sdpMid": "0"
  }
}
```

**Data Fields:**
- ICE candidate object as provided by WebRTC events

### Server → Client Messages

#### 1. Match Found

**Type:** `match_found`

**Description:** Notification that a chat partner has been found.

**Response:**
```json
{
  "type": "match_found",
  "data": {
    "partner": {
      "ID": "550e8400-e29b-41d4-a716-446655440000",
      "Username": "jane_doe"
    }
  }
}
```

**Data Fields:**
- `partner.ID` (string): Partner's unique ID
- `partner.Username` (string): Partner's display name

#### 2. Waiting for Match

**Type:** `waiting`

**Description:** User is in the waiting queue.

**Response:**
```json
{
  "type": "waiting",
  "data": {
    "status": "waiting"
  }
}
```

#### 3. Text Message Received

**Type:** `text_message`

**Description:** Text message from chat partner.

**Response:**
```json
{
  "type": "text_message",
  "data": {
    "message": "Hello there!"
  },
  "from": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Data Fields:**
- `message` (string): Text message content
- `from` (string): Sender's unique ID

#### 4. Partner Left

**Type:** `partner_left`

**Description:** Chat partner has disconnected or moved to next chat.

**Response:**
```json
{
  "type": "partner_left"
}
```

#### 5. WebRTC Messages (Forwarded)

**Types:** `rtc_offer`, `rtc_answer`, `ice_candidate`

**Description:** WebRTC signaling messages forwarded from partner.

**Response:**
```json
{
  "type": "rtc_offer",
  "data": {
    "type": "offer",
    "sdp": "..."
  },
  "from": "partner_id"
}
```

## 🔒 Error Handling

### WebSocket Error Responses

The server doesn't send explicit error messages, but handles errors gracefully:

1. **Invalid Message Format**: Ignored silently
2. **No Partner Available**: Sends `waiting` status
3. **Connection Lost**: Client should reconnect
4. **Invalid Message Type**: Logged server-side, ignored

### HTTP Error Responses

Standard HTTP status codes:

- `200 OK`: Success
- `404 Not Found`: Endpoint doesn't exist
- `500 Internal Server Error`: Server error

## 📱 Frontend Integration

### React/Next.js WebSocket Hook

```javascript
import { useEffect, useRef, useState } from 'react';

export function useWebSocket(url) {
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const ws = useRef(null);

  useEffect(() => {
    ws.current = new WebSocket(url);
    
    ws.current.onopen = () => setConnected(true);
    ws.current.onclose = () => setConnected(false);
    ws.current.onmessage = (event) => {
      const message = JSON.parse(event.data);
      setMessages(prev => [...prev, message]);
    };

    return () => ws.current?.close();
  }, [url]);

  const sendMessage = (type, data) => {
    if (connected) {
      ws.current.send(JSON.stringify({ type, data }));
    }
  };

  return { connected, messages, sendMessage };
}
```

### Usage Example

```javascript
function ChatComponent() {
  const { connected, messages, sendMessage } = useWebSocket('ws://localhost:8080/ws');
  const [username, setUsername] = useState('');
  
  const findMatch = () => {
    sendMessage('find_match', { username });
  };
  
  const sendTextMessage = (text) => {
    sendMessage('text_message', { message: text });
  };
  
  const nextChat = () => {
    sendMessage('next_chat');
  };
  
  return (
    <div>
      {connected ? 'Connected' : 'Disconnected'}
      <button onClick={findMatch}>Find Match</button>
      {/* Rest of your UI */}
    </div>
  );
}
```

## 🧪 Testing

### Manual Testing with curl

#### Test Health Endpoint
```bash
curl -X GET http://localhost:8080/health
```

#### Test Stats Endpoint
```bash
curl -X GET http://localhost:8080/api/stats
```

### WebSocket Testing

Use the included test clients:
- **Simple Chat**: `http://localhost:8080/test_client.html`
- **Video Chat**: `http://localhost:8080/video`

Or use a WebSocket testing tool like `websocat`:

```bash
# Install websocat
cargo install websocat

# Connect to WebSocket
websocat ws://localhost:8080/ws

# Send messages manually
{"type":"find_match","data":{"username":"test_user"}}
{"type":"text_message","data":{"message":"Hello!"}}
```

## 🔧 Rate Limiting & Performance

Currently, the server has no built-in rate limiting. For production:

1. **Add rate limiting middleware**
2. **Implement connection limits per IP**
3. **Add message size limits**
4. **Monitor memory usage**

### Recommended Limits

- Max connections per IP: 5
- Max message size: 1KB
- Messages per second per user: 10
- Idle connection timeout: 30 minutes

## 📊 Monitoring

### Health Check Endpoint

The `/health` endpoint can be used for:
- Load balancer health checks
- Monitoring system probes
- Uptime monitoring

### Statistics Endpoint

The `/api/stats` endpoint provides:
- Real-time user count
- Server performance metrics
- Can be extended for detailed analytics

### Logging

Server logs include:
- Connection events
- Match events
- Error conditions
- WebRTC signaling events

Example log format:
```
2025/08/26 10:30:15 Client abc123 (john_doe) connected. Total clients: 5
2025/08/26 10:30:20 Matched john_doe with jane_doe
2025/08/26 10:30:25 Received message type text_message from user abc123
```

## 🔄 Message Flow Examples

### Complete Chat Session

1. **User Connects**
   ```
   Client → Server: WebSocket connection established
   Server: Assigns unique ID to client
   ```

2. **Find Match**
   ```
   Client → Server: {"type": "find_match", "data": {"username": "john"}}
   Server → Client: {"type": "waiting", "data": {"status": "waiting"}}
   ```

3. **Match Found** (when another user joins)
   ```
   Server → Client 1: {"type": "match_found", "data": {"partner": {"ID": "...", "Username": "jane"}}}
   Server → Client 2: {"type": "match_found", "data": {"partner": {"ID": "...", "Username": "john"}}}
   ```

4. **Text Chat**
   ```
   Client 1 → Server: {"type": "text_message", "data": {"message": "Hello!"}}
   Server → Client 2: {"type": "text_message", "data": {"message": "Hello!"}, "from": "..."}
   ```

5. **Video Call Initiation**
   ```
   Client 1 → Server: {"type": "rtc_offer", "data": {...}}
   Server → Client 2: {"type": "rtc_offer", "data": {...}, "from": "..."}
   Client 2 → Server: {"type": "rtc_answer", "data": {...}}
   Server → Client 1: {"type": "rtc_answer", "data": {...}, "from": "..."}
   ```

6. **Next Chat**
   ```
   Client 1 → Server: {"type": "next_chat"}
   Server → Client 2: {"type": "partner_left"}
   Server → Client 1: {"type": "waiting", "data": {"status": "waiting"}}
   ```