import { ChatInterface } from "@/components/ChatInterface";
import { UsernameInput } from "@/components/UsernameInput";
import { useWebsocket } from "@/hooks/useWebSocket";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type AppState = "username" | "chat";

const Index = () => {
  const [appState, setAppState] = useState<AppState>("username");
  const [username, setUsername] = useState("");
  const [waitingStartTime, setWaitingStartTime] = useState<number>();

  const {
    connectionStatus,
    messages,
    partner,
    waiting: isWaiting,
    findMatch,
    sendTextMessage,
    nextChat,
    disconnect,
    sendRTCOffer,
    sendRTCAnswer,
    sendICECandidate,
  } = useWebsocket(
    import.meta.env.DEV
      ? "ws://localhost:8080/ws"
      : "wss://your-production-domain.com/ws"
  );

  // WebRTC handlers
  const webRTCHandlers = {
    onOffer: (offer: RTCSessionDescriptionInit) => {
      console.log("Sending RTC offer via WebSocket");
      sendRTCOffer(offer);
    },
    onAnswer: (answer: RTCSessionDescriptionInit) => {
      console.log("Sending RTC answer via WebSocket");
      sendRTCAnswer(answer);
    },
    onIceCandidate: (candidate: RTCIceCandidateInit) => {
      console.log("Sending ICE candidate via WebSocket");
      sendICECandidate(candidate as RTCIceCandidate);
    },
  };

  useEffect(() => {
    if (connectionStatus === "error") {
      toast.error("Connection Error", {
        description: "Failed to connect to chat server. Please try again.",
      });
    } else if (connectionStatus === "connected" && appState === "chat") {
      toast.success("Connected", {
        description: "Successfully connected to chat server.",
      });
    }
  }, [connectionStatus, appState]);

  useEffect(() => {
    if (isWaiting && !waitingStartTime) {
      setWaitingStartTime(Date.now());
    } else if (!isWaiting) {
      setWaitingStartTime(undefined);
    }
  }, [isWaiting, waitingStartTime]);

  // Handle partner found
  useEffect(() => {
    if (partner && !isWaiting) {
      toast.success("Match Found!", {
        description: `Connected with ${partner.Username}. Start chatting!`,
      });
    }
  }, [partner, isWaiting]);

  const handleStartChat = (enteredUsername: string) => {
    if (connectionStatus !== "connected") {
      toast.error("Connection Error", {
        description: "Not connected to server. Please wait and try again.",
      });
      return;
    }

    setUsername(enteredUsername);
    setAppState("chat");

    // Start looking for a match
    if (findMatch(enteredUsername)) {
      setWaitingStartTime(Date.now());
      toast.info("Looking for someone...", {
        description: "We're finding you a perfect chat partner!",
      });
    } else {
      toast.error("Error", {
        description: "Failed to start matchmaking. Please try again.",
      });
    }
  };

  const handleSendMessage = (message: string) => {
    if (!sendTextMessage(message)) {
      toast.success("Message Failed", {
        description: "Failed to send message. Please try again.",
      });
    }
  };

  const handleNextChat = () => {
    if (nextChat()) {
      setWaitingStartTime(Date.now());
      toast.info("Looking for next person...", {
        description: "Finding you someone new to chat with!",
      });
    } else {
      toast.error("Error", {
        description: "Failed to find next chat. Please try again.",
      });
    }
  };

  const handleEndChat = () => {
    disconnect();
    setAppState("username");
    setUsername("");
    setWaitingStartTime(undefined);
    toast.info("Chat Ended", {
      description: "You've left the chat. Come back anytime!",
    });
  };


  if (appState === "username") {
    return (
      <UsernameInput
        onStart={handleStartChat}
        isConnecting={connectionStatus === "connecting"}
      />
    );
  }

  return (
    <ChatInterface
      partner={partner}
      messages={messages}
      isWaiting={isWaiting}
      username={username}
      onSendMessage={handleSendMessage}
      onNextChat={handleNextChat}
      onEndChat={handleEndChat}
      webRTCHandlers={webRTCHandlers}
      waitingStartTime={waitingStartTime}
    />
  );
};

export default Index;
