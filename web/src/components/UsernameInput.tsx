import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { MessageCircle, Users, Video } from "lucide-react";

interface UsernameInputProps {
  onStart: (username: string) => void;
  isConnecting: boolean;
}

export const UsernameInput = ({
  onStart,
  isConnecting,
}: UsernameInputProps) => {
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim()) {
      setError("Please enter a username");
      return;
    }

    if (username.trim().length < 2) {
      setError("Username must be at least 2 characters");
      return;
    }

    if (username.trim().length > 20) {
      setError("Username must be less than 20 characters");
      return;
    }

    setError("");
    onStart(username.trim());
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo and Header */}
        <div className="text-center animate-bounce-in">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-primary mb-6 shadow-glow">
            <MessageCircle className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold bg-gradient-primary bg-clip-text text-transparent mb-2">
            baatcheet
          </h1>
          <p className="text-muted-foreground text-lg">
            Connect. Chat. Meet new people.
          </p>
        </div>

        {/* Features */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <Card className="p-4 bg-card border-border text-center">
            <MessageCircle className="w-8 h-8 text-primary mx-auto mb-2" />
            <p className="text-sm font-medium">Text Chat</p>
          </Card>
          <Card className="p-4 bg-card border-border text-center">
            <Video className="w-8 h-8 text-primary mx-auto mb-2" />
            <p className="text-sm font-medium">Video Call</p>
          </Card>
        </div>

        {/* Username Form */}
        <Card className="p-6 bg-card border-border shadow-card">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium mb-2"
              >
                Choose a username
              </label>
              <Input
                id="username"
                type="text"
                placeholder="Enter your username..."
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isConnecting}
                className="bg-input border-border text-foreground placeholder:text-muted-foreground"
                maxLength={20}
              />
              {error && <p className="text-error text-sm mt-1">{error}</p>}
            </div>

            <Button
              type="submit"
              disabled={isConnecting || !username.trim()}
              className="w-full bg-gradient-primary hover:bg-primary-dark text-primary-foreground font-medium py-6 text-lg rounded-xl shadow-chat transition-all duration-300 hover:shadow-glow disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isConnecting ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Connecting...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Start Chatting
                </div>
              )}
            </Button>
          </form>
        </Card>

        {/* Footer */}
        <div className="text-center text-sm text-muted-foreground">
          Made with ❤️ by{" "}
          <a
            href="https://github.com/mayank"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:text-primary-glow transition-colors underline"
          >
            mayank
          </a>
        </div>
      </div>
    </div>
  );
};
