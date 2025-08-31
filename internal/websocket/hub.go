package websocket

import (
	"encoding/json"
	"log"

	"github.com/dev-mayanktiwari/baatcheet/internal/match"
	"github.com/dev-mayanktiwari/baatcheet/internal/models"
)

type Hub struct {
	clients       map[string]*Client
	register      chan *Client
	unregister    chan *Client
	HandleMessage chan MessageWithClient
	matchMaker    *match.MatchMaker
}

func NewHub() *Hub {
	return &Hub{
		clients:       make(map[string]*Client),
		register:      make(chan *Client),
		unregister:    make(chan *Client),
		HandleMessage: make(chan MessageWithClient),
		matchMaker:    match.NewMatchMaker(),
	}
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.HandleRegister(client)

		case client := <-h.unregister:
			h.HandleUnregister(client)

		case msgWithClient := <-h.HandleMessage:
			h.handleMessage(msgWithClient)
		}
	}
}

func (h *Hub) HandleRegister(client *Client) {
	h.clients[client.ID] = client
	log.Printf("Client %s (%s) connected. Total clients: %d",
		client.ID, client.User.Username, len(h.clients))
}

func (h *Hub) HandleUnregister(client *Client) {
	if _, exists := h.clients[client.ID]; exists {
		delete(h.clients, client.ID)
		close(client.Send)
		h.matchMaker.Disconnect(match.User(client.User))

		log.Printf("Client %s disconnected. Total clients: %d",
			client.ID, len(h.clients))
	}
}

func (h *Hub) handleMessage(messageWithClient MessageWithClient) {
	client := messageWithClient.Client
	message := messageWithClient.Message

	log.Printf("Received message type %s from user %s", message.Type, client.ID)

	switch message.Type {
	case FIND_MATCH:
		h.handleFindMatch(client, message)

	case TEXT_MESSAGE:
		h.handleTextMessage(client, message)

	case NEXT_CHAT:
		h.handleNextChat(client, message)

	case RTC_OFFER, RTC_ANSWER, ICE_CANDIDATE:
		h.handleWebRTCSignaling(client, message)

	default:
		log.Printf("Unknown message type: %s", message.Type)
	}
}


func (h *Hub) handleFindMatch(client *Client, message WebSocketMessage) {
	var data FindMatchData
	if err := h.unmarshalMessageData(message.Data, &data); err != nil {
		log.Printf("Error parsing find_match data: %v", err)
		return
	}

	client.User = models.User{
		ID:       client.ID,
		Username: data.Username,
	}

	partner := h.matchMaker.FindMatch(match.User(client.User))

	if partner == nil {
		h.sendToClient(client, WebSocketMessage{
			Type: WAITING,
			Data: map[string]string{"status": "waiting"},
		})
	} else {
		h.notifyMatch(client, models.User(*partner))
	}
}

func (h *Hub) notifyMatch(client *Client, partner models.User) {
	partnerClient, exists := h.clients[partner.ID]
	if !exists {
		log.Printf("Partner client %s not found", partner.ID)
		return
	}

	h.sendToClient(client, WebSocketMessage{
		Type: MATCH_FOUND,
		Data: MatchFoundData{Partner: match.User(partner)},
	})

	h.sendToClient(partnerClient, WebSocketMessage{
		Type: MATCH_FOUND,
		Data: MatchFoundData{Partner: match.User(client.User)},
	})

	log.Printf("Matched %s with %s", client.User.Username, partner.Username)
}

func (h *Hub) handleTextMessage(client *Client, message WebSocketMessage) {
	// Find who the client is chatting with
	// We'll need to modify your MatchMaker to get current partner
	// For now, let's add a simple method to get partner
	partner := h.getClientPartner(client)
	if partner == nil {
		log.Printf("User %s tried to send message but has no partner", client.ID)
		return
	}

	// Forward message to partner
	h.sendToClient(partner, WebSocketMessage{
		Type: TEXT_MESSAGE,
		Data: message.Data,
		From: client.ID,
	})
}

// Handle user wanting next chat
func (h *Hub) handleNextChat(client *Client, message WebSocketMessage) {
	// Use your existing FindNewChat logic
	h.matchMaker.FindNewChat(match.User(client.User))

	// The partner will be put back in queue automatically
	// We should notify both users
	partner := h.getClientPartner(client)
	if partner != nil {
		h.sendToClient(partner, WebSocketMessage{
			Type: PARTNER_LEFT,
		})
	}
}

// Handle WebRTC signaling (offers, answers, ICE candidates)
func (h *Hub) handleWebRTCSignaling(client *Client, message WebSocketMessage) {
	partner := h.getClientPartner(client)
	if partner == nil {
		log.Printf("User %s tried WebRTC signaling but has no partner", client.ID)
		return
	}

	// Forward WebRTC signaling message to partner
	h.sendToClient(partner, WebSocketMessage{
		Type: message.Type,
		Data: message.Data,
		From: client.ID,
	})
}

// Helper: Send message to a specific client
func (h *Hub) sendToClient(client *Client, message WebSocketMessage) {
	select {
	case client.Send <- message:
		// Message queued successfully
	default:
		// Client's send channel is full or closed
		log.Printf("Failed to send message to client %s", client.ID)
		h.HandleUnregister(client)
	}
}

// Helper: Get the partner client for a given client
func (h *Hub) getClientPartner(client *Client) *Client {
	partner := h.matchMaker.GetPartner(match.User(client.User))
	if partner == nil {
		return nil
	}

	return h.clients[partner.ID]
}

// Helper: Unmarshal message data into specific struct
func (h *Hub) unmarshalMessageData(data interface{}, target interface{}) error {
	jsonData, err := json.Marshal(data)
	if err != nil {
		return err
	}
	return json.Unmarshal(jsonData, target)
}

// GetStats returns server statistics as JSON
func (h *Hub) GetStats() string {
	totalClients := len(h.clients)
	waitingClients, activePairs := h.matchMaker.GetCounts()
	
	stats := map[string]interface{}{
		"total_clients":   totalClients,
		"waiting_clients": waitingClients,
		"active_pairs":    activePairs,
		"server_status":   "running",
	}
	
	jsonData, _ := json.Marshal(stats)
	return string(jsonData)
}
