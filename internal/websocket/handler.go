package websocket

import (
	"log"
	"net/http"

	"github.com/google/uuid"
)

// HandleWebSocket upgrades HTTP connection to WebSocket
func HandleWebSocket(hub *Hub, w http.ResponseWriter, r *http.Request) {
	// Upgrade HTTP connection to WebSocket
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("Failed to upgrade connection: %v", err)
		return
	}

	// Generate unique ID for this client
	clientID := uuid.New().String()

	// Create new client
	client := &Client{
		ID:   clientID,
		Conn: conn,
		Send: make(chan WebSocketMessage, 256),
		Hub:  hub,
		// User will be set when they send FIND_MATCH message
	}

	// Register client with hub
	hub.register <- client

	// Start goroutines for this client
	go client.WriteMessage()
	go client.ReadMessages()

	log.Printf("New WebSocket connection established: %s", clientID)
}
