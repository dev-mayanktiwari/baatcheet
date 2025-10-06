import { useCallback, useEffect, useRef, useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface WebSocketMessage {
  type: string;
  data?: any;
  from?: string;
  to?: string;
}

export interface Partner {
  ID: string;
  Username: string;
}

export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "error";

export const useWebsocket = (url: string) => {
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("disconnected");
  const [messages, setMessages] = useState<WebSocketMessage[]>([]);
  const [partner, setPartner] = useState<Partner | null>(null);
  const [waiting, setWaiting] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttempts = 5;

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    setConnectionStatus("connecting");

    try {
      wsRef.current = new WebSocket(url);

      wsRef.current.onopen = () => {
        console.log("WebSocket connected");
        setConnectionStatus("connected");
        reconnectAttemptsRef.current = 0;
      };

      wsRef.current.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          console.log("Received message", message);

          switch (message.type) {
            case "match_found":
              console.log("🎉 Match found with:", message.data.partner);
              setPartner(message.data.partner);
              setWaiting(false); // Explicitly stop waiting when match is found
              break;
            case "waiting":
              console.log("⏳ Waiting for match...");
              setWaiting(true);
              setPartner(null);
              break;
            case "partner_left":
              console.log("👋 Partner left");
              setPartner(null);
              setWaiting(false);
              setMessages([]);
              break;
            case "rtc_offer":
            case "rtc_answer":
            case "ice_candidate":
              // Add these to messages so they can be handled by the component
              setMessages((prev) => [...prev, { ...message, from: "partner" }]);
              break;
            case "text_message": {
              // Mark incoming messages as from partner, not self
              const incomingMessage = {
                ...message,
                from: "partner"
              };
              setMessages((prev) => [...prev, incomingMessage]);
              break;
            }
            default:
              setMessages((prev) => [...prev, message]);
          }
        } catch (error) {
          console.error("Error parsing message:", error);
        }
      };

      wsRef.current.onclose = (event) => {
        console.log("WebSocket closed", event.code, event.reason);
        setConnectionStatus("disconnected");
        setPartner(null);
        setWaiting(false);

        if (
          event.code !== 1000 &&
          reconnectAttemptsRef.current < maxReconnectAttempts
        ) {
          const delay = Math.pow(2, reconnectAttemptsRef.current) * 1000; // Exponential backoff
          reconnectTimeoutRef.current = setTimeout(() => {
            reconnectAttemptsRef.current++;
            connect();
          }, delay);
        }
      };

      wsRef.current.onerror = (error) => {
        console.error("WebSocket error:", error);
        setConnectionStatus("error");
      };
    } catch (error) {
      console.log("WebSocket error", error);
    }
  }, [url]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    if (wsRef.current) {
      wsRef.current.close(1000, "User disconnected");
      wsRef.current = null;
    }

    setConnectionStatus("disconnected");
    setPartner(null);
    setWaiting(false);
    setMessages([]);
  }, []);

  const sendMessage = useCallback((type: string, data?: any) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, data }));
      console.log("Sent message", { type, data });
      return true;
    } else {
      console.warn("WebSocket not connected. Message not sent.", {
        type,
        data,
      });
      return false;
    }
  }, []);

  const findMatch = useCallback((username: string) => {
    console.log("🔍 Finding match for:", username);
    setWaiting(true); // Start waiting immediately
    return sendMessage("find_match", { username });
  }, [sendMessage]);

  const sendTextMessage = useCallback(
    (message: string) => {
      if (sendMessage("text_message", { message })) {
        // Add the sent message to local state immediately for better UX
        const sentMessage: WebSocketMessage = {
          type: "text_message",
          data: { message },
          from: "self",
        };
        setMessages((prev) => [...prev, sentMessage]);
        return true;
      }
      return false;
    },
    [sendMessage]
  );

  const nextChat = useCallback(() => {
    console.log("⏭️ Moving to next chat");
    setPartner(null);
    setMessages([]);
    setWaiting(false);
    return sendMessage("next_chat");
  }, [sendMessage, setPartner, setMessages, setWaiting]);

  const sendRTCOffer = useCallback(
    (offer: RTCSessionDescriptionInit) => {
      return sendMessage("rtc_offer", offer);
    },
    [sendMessage]
  );

  const sendRTCAnswer = useCallback(
    (answer: RTCSessionDescriptionInit) => {
      return sendMessage("rtc_answer", answer);
    },
    [sendMessage]
  );

  const sendICECandidate = useCallback(
    (candidate: RTCIceCandidate) => {
      return sendMessage("ice_candidate", {
        candidate: candidate.candidate,
        sdpMLineIndex: candidate.sdpMLineIndex,
        sdpMid: candidate.sdpMid,
      });
    },
    [sendMessage]
  );

  useEffect(() => {
    connect();

    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, []);

  return {
    connectionStatus,
    messages,
    partner,
    waiting,
    connect,
    disconnect,
    sendMessage,
    findMatch,
    sendTextMessage,
    nextChat,
    sendRTCOffer,
    sendRTCAnswer,
    sendICECandidate,
  };
};
