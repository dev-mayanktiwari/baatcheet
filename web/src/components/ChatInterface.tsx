import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  MessageCircle,
  Send,
  Video,
  SkipForward,
  X,
  Users,
  Clock,
} from "lucide-react";
import type { Partner, WebSocketMessage } from "@/hooks/useWebSocket";
import { VideoCall } from "./VideoCall";

interface ChatInterfaceProps {
  partner: Partner | null;
  messages: WebSocketMessage[];
  isWaiting: boolean;
  username: string;
  onSendMessage: (message: string) => void;
  onNextChat: () => void;
  onEndChat: () => void;
  onStartVideoCall: () => void;
  waitingStartTime?: number;
}

export const ChatInterface = ({
  partner,
  messages,
  isWaiting,
  onSendMessage,
  onNextChat,
  onEndChat,
  onStartVideoCall,
  waitingStartTime,
}: ChatInterfaceProps) => {
  const [newMessage, setNewMessage] = useState("");
  const [showVideo, setShowVideo] = useState(false);
  const [waitingTime, setWaitingTime] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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

  const handleVideoCall = () => {
    setShowVideo(true);
    onStartVideoCall();
  };

  if (isWaiting) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-8 bg-card border-border text-center space-y-6">
          <div className="animate-pulse-waiting">
            <Users className="w-16 h-16 text-waiting mx-auto mb-4" />
          </div>

          <div>
            <h2 className="text-2xl font-bold text-foreground mb-2">
              Finding someone for you...
            </h2>
            <p className="text-muted-foreground">
              Please wait while we connect you with someone awesome
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 text-waiting">
            <Clock className="w-5 h-5" />
            <span className="font-mono text-lg">
              {formatWaitingTime(waitingTime)}
            </span>
          </div>

          <div className="flex justify-center space-x-2">
            <div className="w-2 h-2 bg-waiting rounded-full animate-bounce [animation-delay:-0.3s]"></div>
            <div className="w-2 h-2 bg-waiting rounded-full animate-bounce [animation-delay:-0.15s]"></div>
            <div className="w-2 h-2 bg-waiting rounded-full animate-bounce"></div>
          </div>

          <div className="pt-4">
            <Button
              onClick={onEndChat}
              variant="outline"
              className="border-border text-muted-foreground hover:bg-secondary"
            >
              Cancel
            </Button>
          </div>

          <div className="text-xs text-muted-foreground">
            Maximum wait time: 5 minutes
          </div>
        </Card>
      </div>
    );
  }

  if (!partner) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-8 bg-card border-border text-center">
          <MessageCircle className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-foreground mb-2">
            No active chat
          </h2>
          <p className="text-muted-foreground mb-4">
            Start a new conversation to begin chatting
          </p>
          <Button
            onClick={onEndChat}
            className="bg-gradient-primary hover:bg-primary-dark text-primary-foreground"
          >
            Go Back
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="bg-card border-b border-border p-4 shadow-sm">
        <div className="flex items-center justify-between max-w-4xl mx-auto">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-primary flex items-center justify-center">
              <span className="text-white font-semibold text-sm">
                {partner.Username.charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">
                {partner.Username}
              </h2>
              <div className="flex items-center gap-1 text-xs text-online">
                <div className="w-2 h-2 bg-online rounded-full"></div>
                Online
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={handleVideoCall}
              size="sm"
              className="bg-primary hover:bg-primary-dark text-primary-foreground"
            >
              <Video className="w-4 h-4" />
            </Button>
            <Button
              onClick={onNextChat}
              size="sm"
              variant="outline"
              className="border-border text-muted-foreground hover:bg-secondary"
            >
              <SkipForward className="w-4 h-4" />
            </Button>
            <Button
              onClick={onEndChat}
              size="sm"
              variant="outline"
              className="border-border text-error hover:bg-error/10"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages?.length === 0 && (
            <div className="text-center py-8">
              <MessageCircle className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">
                Say hello to {partner.Username}!
              </p>
            </div>
          )}

          {messages?.map((message, index) => {
            if (message.type !== "text_message") return null;

            const isOwn = message.from === "self";

            return (
              <div
                key={index}
                className={`flex ${isOwn ? "justify-end" : "justify-start"} animate-message-slide`}
              >
                <div
                  className={`max-w-xs px-4 py-2 rounded-2xl ${
                    isOwn
                      ? "bg-gradient-primary text-white rounded-br-md"
                      : "bg-secondary text-secondary-foreground rounded-bl-md"
                  }`}
                >
                  <p className="text-sm">{message.data.message}</p>
                </div>
              </div>
            );
          })}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Message Input */}
      <div className="bg-card border-t border-border p-4">
        <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto">
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              type="text"
              placeholder="Type a message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              className="flex-1 bg-input border-border text-foreground placeholder:text-muted-foreground"
              maxLength={500}
            />
            <Button
              type="submit"
              disabled={!newMessage.trim()}
              className="bg-gradient-primary hover:bg-primary-dark text-primary-foreground disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </form>
      </div>

      {/* Video Call Modal */}
      {showVideo && (
        <VideoCall partner={partner} onClose={() => setShowVideo(false)} />
      )}
    </div>
  );
};
