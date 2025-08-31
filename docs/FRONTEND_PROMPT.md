# BaatCheat Frontend Development Prompt

You are an expert frontend developer tasked with building a modern, real-time video chat application called **BaatCheat** - an Omegle-style random chat platform. Build this using **Next.js 14+ with TypeScript** and create a polished, production-ready application.

## 🎯 Product Overview

**What to Build:** A real-time video chat web application where users can:
- Connect anonymously with random strangers
- Have video + text conversations simultaneously  
- Skip to next partner instantly
- Works seamlessly on mobile and desktop

**Technology Stack:**
- **Frontend:** Next.js 14+ with App Router, TypeScript, Tailwind CSS
- **Backend:** Already implemented Go WebSocket server (provided APIs below)
- **Real-time:** WebSocket + WebRTC for peer-to-peer video

## 🎨 Design Requirements

### Visual Style
- **Modern, clean design** with rounded corners and subtle shadows
- **Mobile-first responsive** design that works on all screen sizes
- **Dark/light theme** support (optional but preferred)
- **Smooth animations** and transitions for better UX
- **Professional color scheme** - choose modern, accessible colors
- **Clear visual hierarchy** with proper typography scaling

### Layout Structure

**Landing Page:**
```
┌─────────────────────────────────────┐
│            BaatCheat                │
│     Random Video Chat Platform      │
│                                     │
│        [Enter Username]             │
│        [Start Chatting]             │
│                                     │
│    🎥 Video Chat  📱 Mobile Ready   │
│    🔒 Anonymous   🌍 Global         │
└─────────────────────────────────────┘
```

**Chat Interface:**
```
Desktop Layout:
┌─────────────────────────────────────────┐
│  [Skip] [Settings] [Leave]              │
├───────────────────┬─────────────────────┤
│                   │                     │
│  Partner Video    │   Your Video        │
│    (larger)       │   (smaller)         │
│                   │                     │
├───────────────────┼─────────────────────┤
│              Chat Messages              │
│  Partner: Hey! 👋                      │
│  You: Hello there!                      │
├─────────────────────────────────────────┤
│ [Type message...] [Send] [🎤] [📹]     │
└─────────────────────────────────────────┘

Mobile Layout:
┌─────────────────┐
│ [Skip] [Leave]  │
├─────────────────┤
│                 │
│  Partner Video  │
│    (fullscreen) │
│                 │
├─────────────────┤
│  Your Video     │
│  (corner PiP)   │
├─────────────────┤
│  Chat Messages  │
│                 │
├─────────────────┤
│[Message] [Send] │
└─────────────────┘
```

## 🔧 Backend Integration - APIs Available

### WebSocket Connection
**URL:** `ws://localhost:8080/ws`

**Connection Pattern:**
```typescript
const ws = new WebSocket('ws://localhost:8080/ws');
ws.onopen = () => console.log('Connected');
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  // Handle different message types
};
```

### HTTP Endpoints

**1. Health Check**
```typescript
GET /health
Response: {
  "status": "running",
  "message": "Server is running!"
}
```

**2. Live Statistics**  
```typescript
GET /api/stats
Response: {
  "total_clients": 25,
  "waiting_clients": 5,
  "active_pairs": 10,
  "server_status": "running"
}
```

### WebSocket Messages - Client to Server

**1. Find a Match**
```typescript
{
  "type": "find_match",
  "data": {
    "username": "john_doe"
  }
}
```

**2. Send Text Message**
```typescript
{
  "type": "text_message",
  "data": {
    "message": "Hello there!"
  }
}
```

**3. Skip to Next Chat**
```typescript
{
  "type": "next_chat"
}
```

**4. WebRTC Video Signaling**
```typescript
// Offer (start video call)
{
  "type": "rtc_offer",
  "data": RTCSessionDescriptionInit // WebRTC offer object
}

// Answer (respond to video call)  
{
  "type": "rtc_answer",
  "data": RTCSessionDescriptionInit // WebRTC answer object
}

// ICE Candidate (connection setup)
{
  "type": "ice_candidate", 
  "data": RTCIceCandidate // ICE candidate object
}
```

### WebSocket Messages - Server to Client

**1. Match Found**
```typescript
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

**2. Waiting for Match**
```typescript
{
  "type": "waiting", 
  "data": {
    "status": "waiting"
  }
}
```

**3. Text Message Received**
```typescript
{
  "type": "text_message",
  "data": {
    "message": "Hey, how are you?"
  },
  "from": "partner_user_id"
}
```

**4. Partner Left**
```typescript
{
  "type": "partner_left"
}
```

**5. WebRTC Signaling (forwarded from partner)**
```typescript
{
  "type": "rtc_offer" | "rtc_answer" | "ice_candidate",
  "data": /* WebRTC data */,
  "from": "partner_user_id"
}
```

## 🚀 User Flow Implementation

### Complete User Journey
1. **Landing Page** → User enters username → clicks "Start Chat"
2. **Permission Request** → Browser asks for camera/mic access  
3. **Finding Match** → Shows loading state while searching
4. **Match Found** → Both video streams appear, chat becomes active
5. **Active Chat** → Video + text chat with partner
6. **Skip/Leave** → User can skip to next partner or leave

### State Management Required
```typescript
interface AppState {
  // Connection
  wsConnected: boolean;
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  
  // User  
  username: string;
  userId: string | null;
  
  // Matching
  matchStatus: 'idle' | 'searching' | 'found' | 'lost';
  partner: { id: string; username: string } | null;
  
  // Media
  localStream: MediaStream | null;
  remoteStream: MediaStream | null; 
  cameraEnabled: boolean;
  microphoneEnabled: boolean;
  
  // Chat
  messages: Array<{
    id: string;
    from: 'user' | 'partner';
    text: string;
    timestamp: Date;
  }>;
  
  // UI
  currentView: 'landing' | 'chat' | 'error';
}
```

## 📱 WebRTC Implementation Guide

### Peer Connection Setup
```typescript
const peerConnection = new RTCPeerConnection({
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
});

// Handle incoming video stream
peerConnection.ontrack = (event) => {
  const remoteVideo = document.getElementById('remoteVideo') as HTMLVideoElement;
  remoteVideo.srcObject = event.streams[0];
};

// Handle ICE candidates
peerConnection.onicecandidate = (event) => {
  if (event.candidate) {
    // Send via WebSocket to partner
    ws.send(JSON.stringify({
      type: 'ice_candidate',
      data: event.candidate
    }));
  }
};
```

### Starting a Video Call
```typescript
// 1. Get user's camera/microphone
const localStream = await navigator.mediaDevices.getUserMedia({
  video: true,
  audio: true
});

// 2. Add to peer connection
localStream.getTracks().forEach(track => {
  peerConnection.addTrack(track, localStream);
});

// 3. Create offer and send to partner
const offer = await peerConnection.createOffer();
await peerConnection.setLocalDescription(offer);

ws.send(JSON.stringify({
  type: 'rtc_offer', 
  data: offer
}));
```

## 🎯 Key Features to Implement

### Must-Have Features
1. **Instant Connection** - WebSocket connects immediately on page load
2. **Auto-Match** - Starts finding match automatically after username entry
3. **Video Chat** - Full WebRTC peer-to-peer video calling
4. **Text Chat** - Real-time messaging alongside video
5. **Skip Function** - One-click skip to next partner
6. **Mobile Responsive** - Perfect mobile experience
7. **Permission Handling** - Graceful camera/mic permission requests
8. **Error Handling** - Handle connection failures, no permissions, etc.

### Nice-to-Have Features
1. **Connection Quality** - Visual indicator of video/audio quality
2. **Typing Indicators** - Show when partner is typing
3. **Sound Effects** - Connection sounds, message sounds
4. **Stats Display** - Show live user count from `/api/stats`
5. **Keyboard Shortcuts** - Space to skip, Enter to send message
6. **Dark/Light Theme** - Theme toggle
7. **Full Screen Video** - Click to expand video to full screen

## 🔒 Important Implementation Notes

### Security & Privacy
- **No data persistence** - Don't store any chat messages or user data
- **Anonymous only** - No user registration or authentication
- **Input sanitization** - Clean all user input before display
- **HTTPS only** - Ensure secure connections in production

### Performance Requirements
- **Fast loading** - Page should load and be interactive within 2 seconds
- **Smooth video** - 30fps video streaming with minimal lag
- **Mobile optimized** - Works well on mobile browsers
- **Memory efficient** - Clean up streams and connections when done

### Error Handling
- **No camera/mic** - Allow text-only chat mode
- **Connection lost** - Auto-reconnect and show appropriate UI
- **Partner disconnect** - Handle gracefully and return to matching
- **Browser compatibility** - Support Chrome, Firefox, Safari, Edge

## 🛠 Recommended Code Structure

```
src/
├── app/
│   ├── page.tsx              # Landing page
│   ├── chat/
│   │   └── page.tsx          # Chat interface
│   └── layout.tsx            # Root layout
├── components/
│   ├── ui/                   # Reusable UI components
│   ├── VideoCall.tsx         # Video chat component
│   ├── TextChat.tsx          # Text messaging
│   ├── UserControls.tsx      # Skip, leave, settings buttons
│   └── StatusIndicator.tsx   # Connection status
├── hooks/
│   ├── useWebSocket.ts       # WebSocket management
│   ├── useWebRTC.ts          # WebRTC peer connection
│   ├── useMediaStream.ts     # Camera/microphone
│   └── useChat.ts            # Message handling
├── store/
│   └── useStore.ts           # Global state management
└── utils/
    ├── websocket.ts          # WebSocket utilities
    └── webrtc.ts             # WebRTC helpers
```

## 🎨 UI/UX Guidelines

### Visual Design Principles
- **Clean and minimal** - Don't overwhelm users with options
- **Consistent spacing** - Use consistent padding/margins throughout
- **Clear visual feedback** - Show loading states, success/error states
- **Accessible colors** - Ensure good contrast for readability
- **Smooth animations** - Use transitions for state changes

### Interaction Design
- **One-click actions** - Skip, leave, toggle camera should be single click
- **Clear visual hierarchy** - Most important actions should be prominent
- **Touch-friendly** - Minimum 44px touch targets for mobile
- **Keyboard navigation** - Support tab navigation and keyboard shortcuts

### Mobile-First Considerations
- **Vertical layout** - Stack elements vertically on mobile
- **Larger touch targets** - Buttons should be easy to tap
- **Readable text** - Minimum 16px font size to prevent zoom
- **Optimized performance** - Efficient rendering for mobile devices

## ✅ Acceptance Criteria

Your implementation should:

1. **Connect to Backend** - Successfully establish WebSocket connection
2. **Complete User Flow** - User can go from landing page → chat → skip → new chat
3. **Video Calling** - WebRTC video calls work between two browser tabs
4. **Text Messaging** - Real-time text chat alongside video
5. **Mobile Responsive** - Works perfectly on mobile devices
6. **Error Handling** - Graceful handling of all error cases
7. **Clean Code** - Well-structured, TypeScript-compliant, commented code
8. **Production Ready** - Optimized, tested, and deployable

## 🚦 Development Approach

**Start with the MVP:**
1. Create basic Next.js setup with TypeScript and Tailwind
2. Implement WebSocket connection and basic messaging
3. Create simple UI for username input and chat interface
4. Add WebRTC video calling functionality
5. Implement responsive design and mobile optimization
6. Add error handling and edge cases
7. Polish UI/UX and add advanced features

**Test thoroughly:**
- Test with two browser tabs/windows
- Test on different screen sizes
- Test error scenarios (no camera, connection lost, etc.)
- Test on mobile devices

Create a modern, polished application that users will love using. Focus on simplicity, performance, and reliability. The backend is already built and tested - your job is to create an amazing frontend experience that integrates seamlessly with it.

Good luck building BaatCheat! 🚀