# Development Guide

Complete development setup and workflow guide for BaatCheat backend development.

## 🚀 Getting Started

### Prerequisites

- **Go 1.19 or higher**
- **Git**
- **Code Editor** (VS Code recommended)
- **Browser** for testing WebSocket connections
- **curl** for API testing

### Initial Setup

```bash
# Clone repository
git clone <repository-url>
cd omegle-clone

# Install dependencies
go mod download

# Verify installation
go version
go env GOPATH
go env GOROOT
```

### Project Structure Overview

```
omegle-clone/
├── cmd/
│   └── main.go                 # Application entry point
├── internal/                   # Private application code
│   ├── match/
│   │   └── matcher.go          # Matching algorithms
│   ├── models/
│   │   └── user.go             # Data models
│   └── websocket/
│       ├── client.go           # Client management
│       ├── handler.go          # WebSocket handlers
│       ├── hub.go              # Central hub
│       └── message.go          # Message definitions
├── docs/                       # Documentation
├── test_client.html           # Simple test client
├── video_chat_client.html     # Full-featured test client
├── go.mod                     # Go module definition
├── go.sum                     # Dependency checksums
└── README.md                  # Project overview
```

## 🛠️ Development Environment Setup

### Go Environment

```bash
# Set GOPATH (if not already set)
export GOPATH=$HOME/go
export PATH=$PATH:$GOPATH/bin

# Enable Go modules
export GO111MODULE=on

# Set proxy (optional, for faster downloads)
export GOPROXY=https://proxy.golang.org,direct
```

### Recommended VS Code Extensions

```json
{
  "recommendations": [
    "golang.go",
    "ms-vscode.vscode-json",
    "bradlc.vscode-tailwindcss",
    "esbenp.prettier-vscode",
    "ms-vscode.live-server"
  ]
}
```

**VS Code Settings (.vscode/settings.json):**
```json
{
    "go.useCodeSnippetsOnFunctionSuggest": true,
    "go.gocodeAutoBuild": true,
    "go.gopath": "",
    "go.goroot": "",
    "go.toolsManagement.autoUpdate": true,
    "go.lintTool": "golangci-lint",
    "go.formatTool": "goimports",
    "go.testFlags": ["-v", "-race"],
    "go.buildFlags": ["-race"],
    "[go]": {
        "editor.formatOnSave": true,
        "editor.codeActionsOnSave": {
            "source.organizeImports": true
        }
    }
}
```

### Install Development Tools

```bash
# Go tools
go install golang.org/x/tools/cmd/goimports@latest
go install github.com/golangci/golangci-lint/cmd/golangci-lint@latest
go install github.com/cosmtrek/air@latest
go install github.com/go-delve/delve/cmd/dlv@latest

# Test tools
go install gotest.tools/gotestsum@latest
go install github.com/rakyll/hey@latest

# Profiling tools
go install github.com/google/pprof@latest
```

## 🏃‍♂️ Running the Application

### Basic Run

```bash
# Run directly
go run cmd/main.go

# Build and run
go build -o server cmd/main.go
./server

# Run with environment variables
PORT=8080 LOG_LEVEL=debug go run cmd/main.go
```

### Hot Reloading with Air

**Create .air.toml:**
```toml
root = "."
testdata_dir = "testdata"
tmp_dir = "tmp"

[build]
  args_bin = []
  bin = "./tmp/main"
  cmd = "go build -o ./tmp/main cmd/main.go"
  delay = 1000
  exclude_dir = ["assets", "tmp", "vendor", "testdata"]
  exclude_file = []
  exclude_regex = ["_test.go"]
  exclude_unchanged = false
  follow_symlink = false
  full_bin = ""
  include_dir = []
  include_ext = ["go", "tpl", "tmpl", "html"]
  include_file = []
  kill_delay = "0s"
  log = "build-errors.log"
  rerun = false
  rerun_delay = 500
  send_interrupt = false
  stop_on_root = false

[color]
  app = ""
  build = "yellow"
  main = "magenta"
  runner = "green"
  watcher = "cyan"

[log]
  main_only = false
  time = false

[misc]
  clean_on_exit = false

[screen]
  clear_on_rebuild = false
  keep_scroll = true
```

**Run with hot reload:**
```bash
# Start with air
air

# Or manually watch
go run cmd/main.go & 
PID=$!
while inotifywait -e modify -r .; do 
    kill $PID
    go run cmd/main.go &
    PID=$!
done
```

### Environment Configuration

**Create .env file:**
```bash
# Server configuration
PORT=8080
LOG_LEVEL=debug
CORS_ORIGINS=*

# Future database configuration
DATABASE_URL=postgres://user:password@localhost/omegle_clone
REDIS_URL=redis://localhost:6379

# Development flags
DEVELOPMENT=true
DEBUG_WEBSOCKET=true
```

**Load environment variables:**
```bash
# Using direnv (recommended)
echo "dotenv" > .envrc
direnv allow

# Or export manually
export $(grep -v '^#' .env | xargs)
```

## 🧪 Testing

### Unit Tests

```bash
# Run all tests
go test ./...

# Run with coverage
go test -cover ./...

# Run with race detection
go test -race ./...

# Verbose output
go test -v ./...

# Run specific test
go test -run TestMatchMaker ./internal/match

# Benchmark tests
go test -bench=. ./...
```

### Test Structure

**Example test file (internal/match/matcher_test.go):**
```go
package match

import (
    "testing"
    "sync"
)

func TestMatchMaker_FindMatch(t *testing.T) {
    mm := NewMatchMaker()
    
    user1 := User{ID: "user1", Username: "Alice"}
    user2 := User{ID: "user2", Username: "Bob"}
    
    // First user should be queued
    partner1 := mm.FindMatch(user1)
    if partner1 != nil {
        t.Error("Expected no partner for first user")
    }
    
    // Second user should match with first
    partner2 := mm.FindMatch(user2)
    if partner2 == nil {
        t.Error("Expected partner for second user")
    }
    
    if partner2.ID != user1.ID {
        t.Errorf("Expected partner %s, got %s", user1.ID, partner2.ID)
    }
}

func TestMatchMaker_Concurrent(t *testing.T) {
    mm := NewMatchMaker()
    var wg sync.WaitGroup
    
    // Test concurrent access
    for i := 0; i < 100; i++ {
        wg.Add(1)
        go func(id int) {
            defer wg.Done()
            user := User{
                ID:       fmt.Sprintf("user%d", id),
                Username: fmt.Sprintf("User%d", id),
            }
            mm.FindMatch(user)
        }(i)
    }
    
    wg.Wait()
    
    // Verify final state
    waiting, active := mm.GetCounts()
    total := waiting + (active * 2)
    if total != 100 {
        t.Errorf("Expected 100 users, got %d", total)
    }
}

func BenchmarkMatchMaker_FindMatch(b *testing.B) {
    mm := NewMatchMaker()
    
    b.ResetTimer()
    for i := 0; i < b.N; i++ {
        user := User{
            ID:       fmt.Sprintf("user%d", i),
            Username: fmt.Sprintf("User%d", i),
        }
        mm.FindMatch(user)
    }
}
```

### Integration Tests

**WebSocket Integration Test:**
```go
package websocket

import (
    "net/http/httptest"
    "testing"
    "github.com/gorilla/websocket"
)

func TestWebSocketIntegration(t *testing.T) {
    // Create test server
    hub := NewHub()
    go hub.Run()
    
    server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        HandleWebSocket(hub, w, r)
    }))
    defer server.Close()
    
    // Convert URL to WebSocket
    wsURL := "ws" + strings.TrimPrefix(server.URL, "http")
    
    // Connect client
    conn, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
    if err != nil {
        t.Fatalf("WebSocket connection failed: %v", err)
    }
    defer conn.Close()
    
    // Test find match
    findMatchMsg := WebSocketMessage{
        Type: FIND_MATCH,
        Data: FindMatchData{Username: "testuser"},
    }
    
    err = conn.WriteJSON(findMatchMsg)
    if err != nil {
        t.Fatalf("Failed to send message: %v", err)
    }
    
    // Read response
    var response WebSocketMessage
    err = conn.ReadJSON(&response)
    if err != nil {
        t.Fatalf("Failed to read response: %v", err)
    }
    
    if response.Type != WAITING {
        t.Errorf("Expected WAITING, got %s", response.Type)
    }
}
```

### Load Testing

```bash
# Install hey for HTTP load testing
go install github.com/rakyll/hey@latest

# Test health endpoint
hey -n 1000 -c 10 http://localhost:8080/health

# Test stats endpoint  
hey -n 1000 -c 10 http://localhost:8080/api/stats
```

**WebSocket Load Test Script:**
```go
// cmd/load-test/main.go
package main

import (
    "flag"
    "fmt"
    "log"
    "sync"
    "time"
    "github.com/gorilla/websocket"
)

func main() {
    var (
        url     = flag.String("url", "ws://localhost:8080/ws", "WebSocket URL")
        clients = flag.Int("clients", 100, "Number of concurrent clients")
        duration = flag.Duration("duration", 30*time.Second, "Test duration")
    )
    flag.Parse()
    
    var wg sync.WaitGroup
    start := time.Now()
    
    for i := 0; i < *clients; i++ {
        wg.Add(1)
        go func(id int) {
            defer wg.Done()
            runClient(id, *url, *duration)
        }(i)
    }
    
    wg.Wait()
    fmt.Printf("Load test completed in %v\n", time.Since(start))
}

func runClient(id int, url string, duration time.Duration) {
    conn, _, err := websocket.DefaultDialer.Dial(url, nil)
    if err != nil {
        log.Printf("Client %d: Connection failed: %v", id, err)
        return
    }
    defer conn.Close()
    
    // Send find match message
    findMatch := map[string]interface{}{
        "type": "find_match",
        "data": map[string]string{
            "username": fmt.Sprintf("user%d", id),
        },
    }
    
    conn.WriteJSON(findMatch)
    
    // Read messages for duration
    done := time.After(duration)
    for {
        select {
        case <-done:
            return
        default:
            var msg map[string]interface{}
            err := conn.ReadJSON(&msg)
            if err != nil {
                log.Printf("Client %d: Read error: %v", id, err)
                return
            }
            // Process message
        }
    }
}
```

## 🐛 Debugging

### Debug Configuration

**Launch.json for VS Code:**
```json
{
    "version": "0.2.0",
    "configurations": [
        {
            "name": "Launch Server",
            "type": "go",
            "request": "launch",
            "mode": "auto",
            "program": "${workspaceFolder}/cmd/main.go",
            "env": {
                "PORT": "8080",
                "LOG_LEVEL": "debug"
            },
            "console": "integratedTerminal"
        },
        {
            "name": "Debug Tests",
            "type": "go",
            "request": "launch",
            "mode": "test",
            "program": "${workspaceFolder}/internal/match",
            "args": ["-test.v"]
        }
    ]
}
```

### Logging Best Practices

```go
import (
    "log"
    "fmt"
    "os"
)

// Set up structured logging
func init() {
    log.SetFlags(log.LstdFlags | log.Lshortfile)
    
    if os.Getenv("LOG_LEVEL") == "debug" {
        log.SetOutput(os.Stdout)
    }
}

// Use consistent log formats
func (h *Hub) logEvent(event string, client *Client, data interface{}) {
    log.Printf("[%s] Client: %s (%s) Data: %+v", 
        event, client.ID, client.User.Username, data)
}

// Example usage
h.logEvent("MATCH_FOUND", client, partner)
h.logEvent("MESSAGE_SENT", client, message)
h.logEvent("CLIENT_DISCONNECT", client, nil)
```

### Profiling

```go
// Add to main.go for development
import _ "net/http/pprof"

func main() {
    // Enable pprof endpoint
    go func() {
        log.Println(http.ListenAndServe("localhost:6060", nil))
    }()
    
    // Your existing server code...
}
```

**Profile the application:**
```bash
# Start server with profiling
go run cmd/main.go

# CPU profile
go tool pprof http://localhost:6060/debug/pprof/profile?seconds=30

# Memory profile
go tool pprof http://localhost:6060/debug/pprof/heap

# Goroutine profile
go tool pprof http://localhost:6060/debug/pprof/goroutine

# Interactive profiling
go tool pprof -http=:8081 profile.pb.gz
```

### Debug WebSocket Connections

**Chrome DevTools:**
1. Open Chrome DevTools (F12)
2. Go to Network tab
3. Filter by "WS" (WebSocket)
4. Inspect WebSocket frames

**WebSocket Testing Tool:**
```bash
# Install websocat
cargo install websocat

# Connect and send messages
websocat ws://localhost:8080/ws

# Interactive session
> {"type":"find_match","data":{"username":"debug_user"}}
< {"type":"waiting","data":{"status":"waiting"}}
```

## 🔧 Code Quality

### Linting Configuration

**Create .golangci.yml:**
```yaml
linters-settings:
  govet:
    check-shadowing: true
  gocyclo:
    min-complexity: 10
  dupl:
    threshold: 100
  goconst:
    min-len: 2
    min-occurrences: 2

linters:
  disable-all: true
  enable:
    - bodyclose
    - deadcode
    - depguard
    - dogsled
    - dupl
    - errcheck
    - gochecknoinits
    - goconst
    - gocyclo
    - gofmt
    - goimports
    - golint
    - goprintffuncname
    - gosec
    - gosimple
    - govet
    - ineffassign
    - interfacer
    - lll
    - misspell
    - nakedret
    - rowserrcheck
    - staticcheck
    - structcheck
    - stylecheck
    - typecheck
    - unconvert
    - unparam
    - unused
    - varcheck
    - whitespace

run:
  deadline: 5m
  skip-dirs:
    - tmp
  skip-files:
    - ".*_test.go"

issues:
  exclude-rules:
    - text: "weak cryptographic primitive"
      linters:
        - gosec
```

**Run linting:**
```bash
# Run linter
golangci-lint run

# Auto-fix issues
golangci-lint run --fix

# Run specific linters
golangci-lint run --enable=gofmt,goimports
```

### Code Formatting

```bash
# Format code
gofmt -w .

# Format with imports
goimports -w .

# Format specific file
gofmt -w internal/websocket/hub.go
```

### Pre-commit Hooks

**Create .git/hooks/pre-commit:**
```bash
#!/bin/bash
# Pre-commit hook

set -e

echo "Running pre-commit checks..."

# Format code
echo "Formatting code..."
goimports -w .

# Run tests
echo "Running tests..."
go test ./...

# Run linter
echo "Running linter..."
golangci-lint run

# Build check
echo "Building..."
go build -o /tmp/server cmd/main.go

echo "Pre-commit checks passed!"
```

```bash
# Make executable
chmod +x .git/hooks/pre-commit
```

## 📝 Documentation Standards

### Code Documentation

```go
// Package websocket provides WebSocket communication for real-time chat
package websocket

// Hub maintains active client connections and routes messages between them.
// It acts as the central coordinator for all WebSocket communications.
type Hub struct {
    // clients holds all currently connected clients indexed by their unique ID
    clients map[string]*Client
    
    // register is a channel for registering new clients
    register chan *Client
    
    // unregister is a channel for unregistering clients
    unregister chan *Client
    
    // HandleMessage processes incoming messages from clients
    HandleMessage chan MessageWithClient
    
    // matchMaker handles user matching logic
    matchMaker *match.MatchMaker
}

// NewHub creates a new Hub instance with initialized channels and components.
// It returns a ready-to-use Hub that can be started with Run().
func NewHub() *Hub {
    return &Hub{
        clients:       make(map[string]*Client),
        register:      make(chan *Client),
        unregister:    make(chan *Client),
        HandleMessage: make(chan MessageWithClient),
        matchMaker:    match.NewMatchMaker(),
    }
}

// HandleRegister processes new client registrations.
// It adds the client to the hub's client map and logs the registration.
//
// Parameters:
//   client: The client to register
func (h *Hub) HandleRegister(client *Client) {
    h.clients[client.ID] = client
    log.Printf("Client %s (%s) connected. Total clients: %d",
        client.ID, client.User.Username, len(h.clients))
}
```

### API Documentation

Keep API documentation up to date in `docs/API.md` when adding new message types or endpoints.

### Changelog Maintenance

**CHANGELOG.md format:**
```markdown
# Changelog

## [Unreleased]
### Added
- New message type for typing indicators
- Rate limiting middleware

### Changed
- Improved matching algorithm performance
- Updated WebRTC signaling flow

### Fixed
- Memory leak in client cleanup
- Race condition in match maker

## [1.0.0] - 2025-08-26
### Added
- Initial release
- Basic text chat functionality
- Video chat support via WebRTC
- Smart user matching with recent partner avoidance
```

## 🚀 Performance Optimization

### Profiling and Benchmarks

```go
// Benchmark matching performance
func BenchmarkMatchMaker_FindMatch(b *testing.B) {
    mm := NewMatchMaker()
    
    // Pre-populate with users
    for i := 0; i < 1000; i++ {
        user := User{
            ID:       fmt.Sprintf("user%d", i),
            Username: fmt.Sprintf("User%d", i),
        }
        mm.FindMatch(user)
    }
    
    b.ResetTimer()
    b.ReportAllocs()
    
    for i := 0; i < b.N; i++ {
        user := User{
            ID:       fmt.Sprintf("bench%d", i),
            Username: fmt.Sprintf("Bench%d", i),
        }
        mm.FindMatch(user)
    }
}
```

### Memory Optimization

```go
// Use object pools for frequently allocated objects
var messagePool = sync.Pool{
    New: func() interface{} {
        return &WebSocketMessage{}
    },
}

func (h *Hub) processMessage(data []byte) {
    msg := messagePool.Get().(*WebSocketMessage)
    defer messagePool.Put(msg)
    
    // Process message...
}
```

### Connection Optimization

```go
// Optimize WebSocket settings
var upgrader = websocket.Upgrader{
    ReadBufferSize:  1024,
    WriteBufferSize: 1024,
    CheckOrigin: func(r *http.Request) bool {
        return true
    },
    EnableCompression: true,
}
```

## 🔄 Development Workflow

### Git Workflow

```bash
# Feature development
git checkout -b feature/new-message-type
# Make changes
git add .
git commit -m "feat: add typing indicator message type"
git push origin feature/new-message-type
# Create pull request

# Bug fixes
git checkout -b fix/memory-leak-client-cleanup
# Fix issue
git add .
git commit -m "fix: resolve memory leak in client cleanup"
git push origin fix/memory-leak-client-cleanup
```

### Commit Message Convention

```
type(scope): subject

body

footer
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation
- `style`: Formatting
- `refactor`: Code restructuring
- `test`: Adding tests
- `chore`: Maintenance

**Examples:**
```
feat(websocket): add typing indicator support

Add new message type TYPING to indicate when users are typing.
Includes both client and server-side handling.

Closes #123

fix(match): resolve race condition in FindMatch

Use proper mutex locking to prevent concurrent access issues
in the matching algorithm.

Fixes #456
```

This development guide provides everything needed to contribute effectively to the BaatCheat project.