import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MessageCircle,
  Send,
  SkipForward,
  X,
  Users,
  Clock,
  Video,
  VideoOff,
  Mic,
  MicOff,
} from "lucide-react";
import type { Partner, WebSocketMessage } from "@/hooks/useWebSocket";
import { useWebRTC } from "@/hooks/useWebRTC";

interface ChatInterfaceProps {
  partner: Partner | null;
  messages: WebSocketMessage[];
  isWaiting: boolean;
  username: string;
  onSendMessage: (message: string) => void;
  onNextChat: () => void;
  onEndChat: () => void;
  webRTCHandlers: {
    onOffer: (offer: RTCSessionDescriptionInit) => void;
    onAnswer: (answer: RTCSessionDescriptionInit) => void;
    onIceCandidate: (candidate: RTCIceCandidateInit) => void;
  };
  waitingStartTime?: number;
}

export const ChatInterface = ({
  partner,
  messages,
  isWaiting,
  onSendMessage,
  onNextChat,
  onEndChat,
  webRTCHandlers,
  waitingStartTime,
}: ChatInterfaceProps) => {
  const [newMessage, setNewMessage] = useState("");
  const [waitingTime, setWaitingTime] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize WebRTC
  const webRTC = useWebRTC(
    webRTCHandlers.onOffer,
    webRTCHandlers.onAnswer,
    webRTCHandlers.onIceCandidate
  );

  // Debug logging for state changes
  useEffect(() => {
    console.log("🔍 State Debug:", {
      partner: partner?.Username || "null",
      isWaiting,
      isCallActive: webRTC.state.isCallActive,
      isInitiating: webRTC.state.isInitiating,
      connectionState: webRTC.state.connectionState,
      hasLocalStream: !!webRTC.state.localStream,
      hasRemoteStream: !!webRTC.state.remoteStream
    });
  }, [partner, isWaiting, webRTC.state]);

  // Handle incoming WebRTC signals with proper message processing
  const processedMessages = useRef<Set<string>>(new Set());
  
  useEffect(() => {
    const rtcMessages = messages.filter(msg => 
      (msg.type === "rtc_offer" || msg.type === "rtc_answer" || msg.type === "ice_candidate") && 
      msg.from === "partner"
    );

    rtcMessages.forEach((message, index) => {
      const messageId = `${message.type}-${Date.now()}-${index}`;
      
      if (!processedMessages.current.has(messageId)) {
        processedMessages.current.add(messageId);
        
        switch (message.type) {
          case "rtc_offer":
            console.log("📥 Received RTC offer, auto-answering...");
            webRTC.answerCall(message.data).catch(error => {
              console.error("Failed to answer call:", error);
            });
            break;
          case "rtc_answer":
            console.log("📥 Received RTC answer...");
            webRTC.handleAnswer(message.data).catch(error => {
              console.error("Failed to handle answer:", error);
            });
            break;
          case "ice_candidate":
            console.log("📥 Received ICE candidate...");
            webRTC.handleIceCandidate(message.data).catch(error => {
              console.error("Failed to handle ICE candidate:", error);
            });
            break;
        }
      }
    });
  }, [messages, webRTC]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-start video call when partner is found and clear processed messages
  useEffect(() => {
    if (partner && !isWaiting && !webRTC.state.isCallActive && !webRTC.state.isInitiating) {
      console.log("�� Partner found, auto-starting video call...");
      // Clear processed messages for new partner
      processedMessages.current.clear();
      
      // Small delay to ensure WebSocket connection is stable
      const timer = setTimeout(() => {
        webRTC.startCall().catch(error => {
          console.error("Failed to start video call:", error);
        });
      }, 500);

      return () => clearTimeout(timer);
    } else if (!partner && webRTC.state.isCallActive) {
      // Partner left - end the call but keep local video
      console.log("👋 Partner left, ending call...");
      webRTC.endCall();
      processedMessages.current.clear();
    }
  }, [partner, isWaiting, webRTC.state.isCallActive, webRTC.state.isInitiating, webRTC]);

  // Focus input when partner is found
  useEffect(() => {
    if (partner && !isWaiting) {
      inputRef.current?.focus();
    }
  }, [partner, isWaiting]);

  // Update waiting time
  useEffect(() => {
    if (isWaiting && waitingStartTime) {
      const interval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - waitingStartTime) / 1000);
        setWaitingTime(elapsed);

        // Auto timeout after 5 minutes (300 seconds)
        if (elapsed >= 300) {
          onEndChat();
        }
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [isWaiting, waitingStartTime, onEndChat]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();

    if (!newMessage.trim() || !partner) return;

    onSendMessage(newMessage.trim());
    setNewMessage("");
  };

  const formatWaitingTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleEndCall = () => {
    webRTC.resetCall();
    onEndChat();
  };

  const handleNextChat = () => {
    webRTC.endCall();
    onNextChat();
  };

  const renderVideoConnectionStatus = () => {
    if (webRTC.state.isInitiating) {
      return "Connecting...";
    }
    
    switch (webRTC.state.connectionState) {
      case "connecting":
        return "Connecting...";
      case "connected":
        return "Connected";
      case "disconnected":
        return "Disconnected";
      case "failed":
        return "Connection Failed";
      default:
        return "Waiting for connection...";
    }
  };

  // Determine if we should show the waiting overlay
  const shouldShowWaitingOverlay = isWaiting && !partner;

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Video Section */}
        <div className="relative bg-black aspect-video">
          {/* Connection Status Overlay - Only show when actually waiting */}
          {shouldShowWaitingOverlay && (
            <div className="absolute inset-0 bg-black/90 flex items-center justify-center z-10">
              <div className="text-center text-white space-y-4">
                <div className="animate-pulse">
                  <Users className="w-16 h-16 text-blue-400 mx-auto mb-4" />
                </div>
                <h2 className="text-2xl font-bold">Looking for someone...</h2>
                <div className="flex items-center justify-center gap-2 text-blue-400">
                  <Clock className="w-5 h-5" />
                  <span className="font-mono text-lg">
                    {formatWaitingTime(waitingTime)}
                  </span>
                </div>
                <div className="flex justify-center space-x-2">
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
                </div>
              </div>
            </div>
          )}

          {/* Matched Status */}
          {partner && !isWaiting && (
            <div className="absolute top-4 left-4 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-medium z-20">
              ✓ Connected with {partner.Username}
            </div>
          )}

          {/* Video Connection Status */}
          {partner && !isWaiting && (
            <div className="absolute top-4 right-4 bg-black/70 text-white px-3 py-1 rounded-full text-sm font-medium z-20">
              📹 {renderVideoConnectionStatus()}
            </div>
          )}

          {/* Remote Video */}
          <video
            ref={webRTC.remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover bg-gray-900"
          />

          {/* No Remote Video Placeholder - Only show when we have a partner but no remote stream */}
          {partner && !isWaiting && !webRTC.state.remoteStream && (
            <div className="absolute inset-0 bg-gray-800 flex items-center justify-center text-white">
              <div className="text-center">
                <Video className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                <p className="text-lg">Waiting for {partner.Username}'s video...</p>
                <p className="text-sm text-gray-400 mt-2">
                  {renderVideoConnectionStatus()}
                </p>
              </div>
            </div>
          )}

          {/* Local Video (Picture-in-Picture) */}
          <div className="absolute bottom-4 right-4 w-32 h-24 bg-gray-800 rounded-lg overflow-hidden border-2 border-white/20">
            <video
              ref={webRTC.localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {!webRTC.state.isVideoEnabled && (
              <div className="absolute inset-0 bg-gray-800 flex items-center justify-center">
                <VideoOff className="w-6 h-6 text-gray-400" />
              </div>
            )}
            {!webRTC.state.localStream && (
              <div className="absolute inset-0 bg-gray-800 flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>

          {/* Video Controls */}
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex items-center gap-3 bg-black/70 rounded-full px-4 py-2">
            <Button
              onClick={webRTC.toggleAudio}
              size="sm"
              variant={webRTC.state.isAudioEnabled ? "outline" : "destructive"}
              className="rounded-full w-10 h-10 p-0 border-white/30 text-white hover:bg-white/20"
            >
              {webRTC.state.isAudioEnabled ? (
                <Mic className="w-4 h-4" />
              ) : (
                <MicOff className="w-4 h-4" />
              )}
            </Button>

            <Button
              onClick={webRTC.toggleVideo}
              size="sm"
              variant={webRTC.state.isVideoEnabled ? "outline" : "destructive"}
              className="rounded-full w-10 h-10 p-0 border-white/30 text-white hover:bg-white/20"
            >
              {webRTC.state.isVideoEnabled ? (
                <Video className="w-4 h-4" />
              ) : (
                <VideoOff className="w-4 h-4" />
              )}
            </Button>

            <Button
              onClick={handleNextChat}
              size="sm"
              variant="outline"
              className="rounded-full w-10 h-10 p-0 border-white/30 text-white hover:bg-white/20"
            >
              <SkipForward className="w-4 h-4" />
            </Button>

            <Button
              onClick={handleEndCall}
              size="sm"
              className="rounded-full w-10 h-10 p-0 bg-red-500 hover:bg-red-600 text-white"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Chat Section */}
        <div className="h-80 bg-white flex flex-col">
          {/* Chat Header */}
          <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-blue-500" />
              <h3 className="font-semibold text-gray-900">
                {partner ? `Chat with ${partner.Username}` : "Chat"}
              </h3>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages?.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">
                  {partner ? `Say hello to ${partner.Username}!` : "No messages yet"}
                </p>
              </div>
            )}

            {messages?.map((message, index) => {
              if (message.type !== "text_message") return null;

              const isOwn = message.from === "self";

              return (
                <div
                  key={index}
                  className={`flex ${isOwn ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[70%] px-3 py-2 rounded-2xl text-sm ${
                      isOwn
                        ? "bg-blue-500 text-white rounded-br-md"
                        : "bg-gray-200 text-gray-900 rounded-bl-md"
                    }`}
                  >
                    <p className="break-words">{message.data?.message}</p>
                  </div>
                </div>
              );
            })}

            <div ref={messagesEndRef} />
          </div>

          {/* Message Input */}
          <div className="p-4 border-t border-gray-200 bg-gray-50">
            <form onSubmit={handleSendMessage}>
              <div className="flex gap-2">
                <Input
                  ref={inputRef}
                  type="text"
                  placeholder="Type a message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  className="flex-1 h-10"
                  maxLength={500}
                  disabled={!partner}
                />
                <Button
                  type="submit"
                  disabled={!newMessage.trim() || !partner}
                  size="sm"
                  className="px-3 h-10"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
