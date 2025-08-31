# Contributing to BaatCheat

We welcome contributions to BaatCheat! This document provides guidelines for contributing to the project.

## 🚀 Getting Started

### Prerequisites

- **Go 1.19+**
- **Git**
- **Make** (for build automation)
- **Docker** (optional, for containerized development)

### Development Setup

1. **Fork and Clone**
   ```bash
   git clone https://github.com/yourusername/omegle-clone.git
   cd omegle-clone
   ```

2. **Install Dependencies**
   ```bash
   make mod
   make install-tools
   ```

3. **Run Development Server**
   ```bash
   make dev
   ```

4. **Verify Setup**
   ```bash
   make health
   # Should return: {"status": "running", "message": "Server is running!"}
   ```

## 📋 How to Contribute

### Reporting Issues

Before creating an issue, please:

1. **Search existing issues** to avoid duplicates
2. **Use the issue template** when available
3. **Provide detailed information**:
   - Go version (`go version`)
   - Operating system
   - Steps to reproduce
   - Expected vs actual behavior
   - Relevant logs or error messages

### Suggesting Features

For feature requests:

1. **Check existing feature requests** first
2. **Describe the use case** clearly
3. **Explain the expected behavior**
4. **Consider implementation complexity**
5. **Be open to discussion** and alternatives

### Code Contributions

#### 1. Choose an Issue

- Look for issues labeled `good first issue` for beginners
- Check issues labeled `help wanted` for community contributions
- Comment on issues to express interest and avoid duplicate work

#### 2. Create a Branch

```bash
# For features
git checkout -b feature/add-typing-indicator

# For bug fixes
git checkout -b fix/memory-leak-client-cleanup

# For documentation
git checkout -b docs/update-api-reference
```

#### 3. Make Changes

- **Follow coding standards** (see Code Style section)
- **Write tests** for new functionality
- **Update documentation** as needed
- **Keep commits atomic** and focused

#### 4. Test Your Changes

```bash
# Run all checks
make check

# Run specific tests
make test
make test-cover

# Format and lint
make fmt
make lint
```

#### 5. Submit Pull Request

- **Use descriptive PR titles**
- **Reference related issues** (`Fixes #123`, `Closes #456`)
- **Describe changes** in detail
- **Include screenshots** for UI changes
- **Ensure CI passes** before requesting review

## 🎯 Code Style Guidelines

### Go Code Standards

#### Naming Conventions

```go
// Good: Descriptive names
type WebSocketMessage struct {
    Type MessageType `json:"type"`
    Data interface{} `json:"data"`
    From string      `json:"from"`
}

func (h *Hub) HandleRegister(client *Client) {
    // Implementation
}

// Bad: Unclear names
type WSMsg struct {
    T string      `json:"t"`
    D interface{} `json:"d"`
}

func (h *Hub) reg(c *Client) {
    // Implementation
}
```

#### Error Handling

```go
// Good: Explicit error handling
func (c *Client) ReadMessages() {
    defer func() {
        if r := recover(); r != nil {
            log.Printf("Panic in ReadMessages: %v", r)
        }
        c.Hub.unregister <- c
        c.Conn.Close()
    }()

    for {
        var message WebSocketMessage
        err := c.Conn.ReadJSON(&message)
        if err != nil {
            if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
                log.Printf("WebSocket error: %v", err)
            }
            return
        }
        // Process message
    }
}

// Bad: Ignoring errors
func (c *Client) ReadMessages() {
    for {
        var message WebSocketMessage
        c.Conn.ReadJSON(&message) // Error ignored
        // Process message
    }
}
```

#### Documentation

```go
// Package websocket provides real-time communication functionality
package websocket

// MessageType represents different types of WebSocket messages
type MessageType string

// WebSocket message types for client-server communication
const (
    // FIND_MATCH is sent by clients to request a chat partner
    FIND_MATCH MessageType = "find_match"
    
    // MATCH_FOUND is sent by server when a partner is found
    MATCH_FOUND MessageType = "match_found"
)

// Hub manages all active WebSocket connections and routes messages.
// It serves as the central coordination point for the chat system.
type Hub struct {
    clients       map[string]*Client
    register      chan *Client
    unregister    chan *Client
    HandleMessage chan MessageWithClient
    matchMaker    *match.MatchMaker
}

// NewHub creates and initializes a new Hub instance.
// The returned Hub is ready to use but must be started with Run().
func NewHub() *Hub {
    return &Hub{
        clients:       make(map[string]*Client),
        register:      make(chan *Client),
        unregister:    make(chan *Client),
        HandleMessage: make(chan MessageWithClient),
        matchMaker:    match.NewMatchMaker(),
    }
}
```

### Testing Standards

#### Unit Tests

```go
package match

import (
    "testing"
    "sync"
)

func TestMatchMaker_FindMatch_SingleUser(t *testing.T) {
    mm := NewMatchMaker()
    user := User{ID: "user1", Username: "Alice"}
    
    partner := mm.FindMatch(user)
    
    if partner != nil {
        t.Error("Expected no partner for single user")
    }
    
    waiting, active := mm.GetCounts()
    if waiting != 1 {
        t.Errorf("Expected 1 waiting user, got %d", waiting)
    }
    if active != 0 {
        t.Errorf("Expected 0 active pairs, got %d", active)
    }
}

func TestMatchMaker_FindMatch_TwoUsers(t *testing.T) {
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
        t.Fatal("Expected partner for second user")
    }
    
    if partner2.ID != user1.ID {
        t.Errorf("Expected partner %s, got %s", user1.ID, partner2.ID)
    }
}

func TestMatchMaker_Concurrent_Access(t *testing.T) {
    mm := NewMatchMaker()
    var wg sync.WaitGroup
    userCount := 100
    
    for i := 0; i < userCount; i++ {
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
    
    waiting, active := mm.GetCounts()
    total := waiting + (active * 2)
    if total != userCount {
        t.Errorf("Expected %d total users, got %d", userCount, total)
    }
}
```

#### Integration Tests

```go
func TestWebSocketIntegration(t *testing.T) {
    hub := NewHub()
    go hub.Run()
    
    server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        HandleWebSocket(hub, w, r)
    }))
    defer server.Close()
    
    wsURL := "ws" + strings.TrimPrefix(server.URL, "http")
    
    // Connect two clients
    conn1, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
    require.NoError(t, err)
    defer conn1.Close()
    
    conn2, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
    require.NoError(t, err)
    defer conn2.Close()
    
    // Client 1 finds match
    err = conn1.WriteJSON(WebSocketMessage{
        Type: FIND_MATCH,
        Data: FindMatchData{Username: "user1"},
    })
    require.NoError(t, err)
    
    // Client 2 finds match
    err = conn2.WriteJSON(WebSocketMessage{
        Type: FIND_MATCH,
        Data: FindMatchData{Username: "user2"},
    })
    require.NoError(t, err)
    
    // Both should receive match found
    var msg1, msg2 WebSocketMessage
    err = conn1.ReadJSON(&msg1)
    require.NoError(t, err)
    
    err = conn2.ReadJSON(&msg2)
    require.NoError(t, err)
    
    assert.Equal(t, MATCH_FOUND, msg1.Type)
    assert.Equal(t, MATCH_FOUND, msg2.Type)
}
```

## 🔄 Pull Request Process

### PR Checklist

Before submitting a pull request, ensure:

- [ ] **Code follows style guidelines**
- [ ] **All tests pass** (`make test`)
- [ ] **Code is formatted** (`make fmt`)
- [ ] **Linter passes** (`make lint`)
- [ ] **Documentation is updated**
- [ ] **Commit messages are descriptive**
- [ ] **PR description explains the changes**
- [ ] **Related issues are referenced**

### PR Template

When creating a pull request, use this template:

```markdown
## Description
Brief description of the changes made.

## Type of Change
- [ ] Bug fix (non-breaking change that fixes an issue)
- [ ] New feature (non-breaking change that adds functionality)
- [ ] Breaking change (fix or feature that would cause existing functionality to not work as expected)
- [ ] Documentation update

## Related Issues
Fixes #123
Closes #456

## Changes Made
- Added typing indicator message type
- Updated client to handle typing events
- Added tests for typing functionality
- Updated API documentation

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing completed
- [ ] All tests pass

## Screenshots (if applicable)
[Add screenshots for UI changes]

## Additional Notes
Any additional information about the implementation.
```

### Review Process

1. **Automated Checks**: CI runs tests, linting, and formatting checks
2. **Code Review**: Maintainers review code for quality and consistency  
3. **Discussion**: Address feedback and make requested changes
4. **Approval**: PR is approved by maintainers
5. **Merge**: PR is merged into main branch

## 🏗️ Architecture Guidelines

### Adding New Features

When adding new features:

1. **Design First**: Consider the impact on existing architecture
2. **Keep It Simple**: Avoid over-engineering solutions
3. **Maintain Consistency**: Follow existing patterns and conventions
4. **Consider Performance**: Think about scalability implications
5. **Document Behavior**: Update API documentation and code comments

### Message Types

When adding new WebSocket message types:

1. **Add to Constants**:
   ```go
   const (
       // Existing types...
       NEW_MESSAGE_TYPE MessageType = "new_message_type"
   )
   ```

2. **Add Data Structure**:
   ```go
   type NewMessageData struct {
       Field1 string `json:"field1"`
       Field2 int    `json:"field2"`
   }
   ```

3. **Add Handler**:
   ```go
   func (h *Hub) handleNewMessage(client *Client, message WebSocketMessage) {
       var data NewMessageData
       if err := h.unmarshalMessageData(message.Data, &data); err != nil {
           log.Printf("Error parsing new_message data: %v", err)
           return
       }
       
       // Handle the message
   }
   ```

4. **Update Router**:
   ```go
   func (h *Hub) handleMessage(messageWithClient MessageWithClient) {
       switch message.Type {
       // Existing cases...
       case NEW_MESSAGE_TYPE:
           h.handleNewMessage(client, message)
       }
   }
   ```

5. **Add Tests**:
   ```go
   func TestHub_HandleNewMessage(t *testing.T) {
       // Test implementation
   }
   ```

6. **Update Documentation**:
   - Add to `docs/API.md`
   - Update README if user-facing

## 🐛 Debugging Guidelines

### Logging

Use structured logging for debugging:

```go
log.Printf("[%s] Client: %s, Event: %s, Data: %+v", 
    time.Now().Format("15:04:05"), 
    client.ID, 
    "MATCH_FOUND", 
    data)
```

### Common Issues

#### Memory Leaks
- Always close channels and connections
- Use `defer` for cleanup
- Monitor goroutine count

#### Race Conditions
- Use mutexes for shared state
- Prefer channels for communication
- Test with `-race` flag

#### WebSocket Issues
- Check connection state before sending
- Handle connection errors gracefully
- Implement proper cleanup

## 📚 Resources

### Go Resources
- [Effective Go](https://golang.org/doc/effective_go.html)
- [Go Code Review Comments](https://github.com/golang/go/wiki/CodeReviewComments)
- [Go Testing](https://golang.org/pkg/testing/)

### WebSocket Resources
- [Gorilla WebSocket](https://github.com/gorilla/websocket)
- [WebSocket RFC](https://tools.ietf.org/html/rfc6455)

### WebRTC Resources
- [WebRTC API](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API)
- [WebRTC Samples](https://webrtc.github.io/samples/)

## 🤝 Community

### Communication

- **GitHub Issues**: Bug reports and feature requests
- **GitHub Discussions**: General questions and discussions
- **Pull Requests**: Code contributions and reviews

### Code of Conduct

We follow a simple code of conduct:

1. **Be respectful** in all interactions
2. **Be constructive** with feedback and criticism
3. **Be inclusive** and welcome newcomers
4. **Be professional** in all communications

### Recognition

Contributors are recognized through:
- **GitHub contributor list**
- **Release notes mentions**
- **Special thanks in documentation**

Thank you for contributing to BaatCheat! 🎉