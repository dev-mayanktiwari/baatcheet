package websocket

import "github.com/dev-mayanktiwari/baatcheet/internal/match"

type MessageType string

const (

	// Matching
	FIND_MATCH   MessageType = "find_match"
	MATCH_FOUND  MessageType = "match_found"
	WAITING      MessageType = "waiting"
	PARTNER_LEFT MessageType = "partner_left"

	// WebRTC
	RTC_OFFER     MessageType = "rtc_offer"
	RTC_ANSWER    MessageType = "rtc_answer"
	ICE_CANDIDATE MessageType = "ice_candidate"

	// CHAT karo
	TEXT_MESSAGE MessageType = "text_message"
	TYPING       MessageType = "typing"

	// ACTIONS
	NEXT_CHAT  MessageType = "next_chat"
	DISCONNECT MessageType = "disconnect"
)

type WebSocketMessage struct {
	Type MessageType `json:"type"`
	Data interface{} `json:"data"`
	From string      `json:"from"`
	To   string      `json:"to"`
}

type FindMatchData struct {
	Username string `json:"username"`
}

type MatchFoundData struct {
	Partner match.User `json:"partner"`
}

type TextMessageData struct {
	Message string `json:"message"`
}