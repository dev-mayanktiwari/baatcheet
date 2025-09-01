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
  const [messasges, setMessages] = useState<WebSocketMessage[]>([]);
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
              setPartner(message.data.partner);
              break;
            case "waiting":
              setWaiting(true);
              setPartner(null);
              break;
            case "partner_left":
              setPartner(null);
              setWaiting(false);
              setMessages([]);
              break;
            case "text_message":
              setMessages((prev) => [...prev, message]);
              break;
            default:
              setMessages((prev) => [...prev, message]);
          }
        } catch (error) {
          console.error("Error parsing message:", error);
        }
      };

      // @ts-ignore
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

      // @ts-ignore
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
    return sendMessage("find_match", { username });
  }, []);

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
    setPartner(null);
    setMessages([]);
    setWaiting(false);
    return sendMessage("next_chat");
  }, [sendMessage]);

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
    messasges,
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
