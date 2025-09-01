import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  PhoneOff,
  X,
  Maximize2,
  Minimize2,
} from "lucide-react";
import type { Partner } from "@/hooks/useWebSocket";
import { useWebRTC } from "@/hooks/useWebRTC";

interface VideoCallProps {
  partner: Partner;
  onClose: () => void;
}

export const VideoCall = ({ partner, onClose }: VideoCallProps) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [callStatus, setCallStatus] = useState<
    "calling" | "connected" | "failed"
  >("calling");

  const {
    state,
    localVideoRef,
    remoteVideoRef,
    startCall,
    endCall,
    toggleVideo,
    toggleAudio,
  } = useWebRTC(
    (offer) => {
      // Handle WebRTC offer - send to partner via WebSocket
      console.log("Sending offer:", offer);
    },
    (answer) => {
      // Handle WebRTC answer - send to partner via WebSocket
      console.log("Sending answer:", answer);
    },
    (candidate) => {
      // Handle ICE candidate - send to partner via WebSocket
      console.log("Sending ICE candidate:", candidate);
    }
  );

  useEffect(() => {
    // Start the call when component mounts
    startCall().catch((error) => {
      console.error("Failed to start call:", error);
      setCallStatus("failed");
    });

    // Cleanup on unmount
    return () => {
      endCall();
    };
  }, [startCall, endCall]);

  useEffect(() => {
    // Update call status based on connection state
    if (state.connectionState === "connected") {
      setCallStatus("connected");
    } else if (state.connectionState === "failed") {
      setCallStatus("failed");
    }
  }, [state.connectionState]);

  const handleEndCall = () => {
    endCall();
    onClose();
  };

  const toggleFullscreen = () => {
    if (!isFullscreen) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    setIsFullscreen(!isFullscreen);
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <Card
        className={`bg-card border-border overflow-hidden ${
          isFullscreen ? "w-full h-full" : "w-full max-w-4xl h-[80vh]"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 bg-card/50 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-primary flex items-center justify-center">
              <span className="text-white font-semibold text-sm">
                {partner.Username.charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <h3 className="font-semibold text-foreground">
                {partner.Username}
              </h3>
              <p className="text-xs text-muted-foreground">
                {callStatus === "calling" && "Calling..."}
                {callStatus === "connected" && "Connected"}
                {callStatus === "failed" && "Call failed"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={toggleFullscreen}
              size="sm"
              variant="outline"
              className="border-border"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </Button>
            <Button
              onClick={onClose}
              size="sm"
              variant="outline"
              className="border-border"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Video Area */}
        <div className="relative flex-1 bg-black">
          {/* Remote Video (Main) */}
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />

          {/* Local Video (Picture-in-Picture) */}
          <div className="absolute top-4 right-4 w-48 h-36 bg-card rounded-lg overflow-hidden border border-border">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {!state.isVideoEnabled && (
              <div className="absolute inset-0 bg-gray-800 flex items-center justify-center">
                <VideoOff className="w-8 h-8 text-gray-400" />
              </div>
            )}
          </div>

          {/* Call Status Overlay */}
          {callStatus === "calling" && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <div className="text-center text-white">
                <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-lg">Calling {partner.Username}...</p>
                <p className="text-sm text-gray-300 mt-2">
                  Waiting for them to answer
                </p>
              </div>
            </div>
          )}

          {callStatus === "failed" && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <div className="text-center text-white">
                <X className="w-16 h-16 text-red-400 mx-auto mb-4" />
                <p className="text-lg">Call Failed</p>
                <p className="text-sm text-gray-300 mt-2">Unable to connect</p>
                <Button
                  onClick={handleEndCall}
                  className="mt-4 bg-red-500 hover:bg-red-600 text-white"
                >
                  Close
                </Button>
              </div>
            </div>
          )}

          {/* No Remote Video Placeholder */}
          {!state.remoteStream && callStatus === "connected" && (
            <div className="absolute inset-0 bg-gray-800 flex items-center justify-center">
              <div className="text-center text-gray-400">
                <Video className="w-16 h-16 mx-auto mb-4" />
                <p>Waiting for {partner.Username}'s video...</p>
              </div>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-4 p-6 bg-card/50 backdrop-blur">
          <Button
            onClick={toggleAudio}
            size="lg"
            variant={state.isAudioEnabled ? "outline" : "destructive"}
            className="rounded-full w-12 h-12 p-0"
          >
            {state.isAudioEnabled ? (
              <Mic className="w-5 h-5" />
            ) : (
              <MicOff className="w-5 h-5" />
            )}
          </Button>

          <Button
            onClick={toggleVideo}
            size="lg"
            variant={state.isVideoEnabled ? "outline" : "destructive"}
            className="rounded-full w-12 h-12 p-0"
          >
            {state.isVideoEnabled ? (
              <Video className="w-5 h-5" />
            ) : (
              <VideoOff className="w-5 h-5" />
            )}
          </Button>

          <Button
            onClick={handleEndCall}
            size="lg"
            className="rounded-full w-12 h-12 p-0 bg-red-500 hover:bg-red-600 text-white"
          >
            <PhoneOff className="w-5 h-5" />
          </Button>
        </div>
      </Card>
    </div>
  );
};
