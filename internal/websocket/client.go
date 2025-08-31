package websocket

import (
	"log"
	"net/http"

	"github.com/dev-mayanktiwari/baatcheet/internal/models"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		// Allow all origins for development
		// In production, you should specify allowed origins
		return true
	},
}

type Client struct {
	ID   string
	User models.User
	Conn *websocket.Conn
	Send chan WebSocketMessage
	Hub  *Hub
}

func (c *Client) ReadMessages() {
	defer func() {
		c.Hub.unregister <- c
		c.Conn.Close()
	}()

	for {
		var message WebSocketMessage
		err := c.Conn.ReadJSON(&message)
		if err != nil {
			log.Printf("Error reading message: %v", err)
			return 
		}

		message.From = c.ID

		c.Hub.HandleMessage <- MessageWithClient{
			Client:  c,
			Message: message,
		}
	}
}

func (c *Client) WriteMessage() {
	defer c.Conn.Close()

	for {
		select {
		case message, ok := <- c.Send:
			if !ok {
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			if err := c.Conn.WriteJSON(message); err != nil {
				log.Printf("Error writing message : %v", err)
				return 
			}
		}
	}
}

type MessageWithClient struct {
    Client  *Client
    Message WebSocketMessage
}