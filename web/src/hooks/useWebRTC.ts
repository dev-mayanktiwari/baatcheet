import { useRef, useCallback, useState, useEffect } from "react";

export interface WebRTCState {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isCallActive: boolean;
  isVideoEnabled: boolean;
  isAudioEnabled: boolean;
  connectionState: RTCPeerConnectionState;
  isInitiating: boolean;
}

export const useWebRTC = (
  onOffer: (offer: RTCSessionDescriptionInit) => void,
  onAnswer: (answer: RTCSessionDescriptionInit) => void,
  onIceCandidate: (candidate: RTCIceCandidate) => void
) => {
  const [state, setState] = useState<WebRTCState>({
    localStream: null,
    remoteStream: null,
    isCallActive: false,
    isVideoEnabled: true,
    isAudioEnabled: true,
    connectionState: "new",
    isInitiating: false,
  });

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  // Enhanced ICE servers configuration
  const iceServers = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun3.l.google.com:19302" },
      { urls: "stun:stun4.l.google.com:19302" },
    ],
  };

  // Initialize local video early
  const initializeLocalVideo = useCallback(async () => {
    if (localStreamRef.current) {
      return localStreamRef.current;
    }

    try {
      console.log("Requesting user media...");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      console.log("Media stream obtained:", stream);
      localStreamRef.current = stream;

      setState((prev) => ({
        ...prev,
        localStream: stream,
        isVideoEnabled: true,
        isAudioEnabled: true,
      }));

      // Immediately attach to video element
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        console.log("Local video attached to video element");
      }

      return stream;
    } catch (error) {
      console.error("Error accessing media devices:", error);
      throw error;
    }
  }, []);

  const createPeerConnection = useCallback(() => {
    console.log("Creating new peer connection...");
    
    if (peerConnectionRef.current) {
      console.log("Closing existing peer connection");
      peerConnectionRef.current.close();
    }

    const pc = new RTCPeerConnection(iceServers);
    peerConnectionRef.current = pc;

    // Handle connection state changes
    pc.onconnectionstatechange = () => {
      console.log("Connection state changed:", pc.connectionState);
      setState((prev) => ({ ...prev, connectionState: pc.connectionState }));

      if (pc.connectionState === "connected") {
        console.log("✅ WebRTC connection established successfully!");
      } else if (
        pc.connectionState === "failed" ||
        pc.connectionState === "disconnected"
      ) {
        console.log("❌ WebRTC connection failed or disconnected");
        // Don't automatically end call on disconnect, let the UI handle it
      }
    };

    // Handle ICE connection state changes
    pc.oniceconnectionstatechange = () => {
      console.log("ICE connection state:", pc.iceConnectionState);
      
      // Handle ICE connection failures
      if (pc.iceConnectionState === "failed" || pc.iceConnectionState === "disconnected") {
        console.log("ICE connection failed, attempting to restart...");
        // Could implement ICE restart here if needed
      }
    };

    // Handle ICE gathering state changes
    pc.onicegatheringstatechange = () => {
      console.log("ICE gathering state:", pc.iceGatheringState);
    };

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log("Sending ICE candidate:", event.candidate);
        onIceCandidate(event.candidate);
      } else {
        console.log("ICE gathering completed");
      }
    };

    // Handle remote stream
    pc.ontrack = (event) => {
      console.log("Received remote track:", event);
      const [remoteStream] = event.streams;
      
      setState((prev) => ({ ...prev, remoteStream }));

      if (remoteVideoRef.current) {
        console.log("Attaching remote stream to video element");
        remoteVideoRef.current.srcObject = remoteStream;
      }
    };

    return pc;
  }, [onIceCandidate]);

  const startCall = useCallback(async () => {
    try {
      console.log("🚀 Starting call...");
      setState((prev) => ({ ...prev, isInitiating: true }));
      
      const stream = await initializeLocalVideo();
      const pc = createPeerConnection();

      // Add local stream to peer connection
      console.log("Adding local tracks to peer connection");
      stream.getTracks().forEach((track) => {
        console.log("Adding track:", track.kind, track.enabled);
        pc.addTrack(track, stream);
      });

      // Create and send offer
      console.log("Creating offer...");
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      
      console.log("Setting local description...");
      await pc.setLocalDescription(offer);
      
      console.log("Sending offer via WebSocket");
      onOffer(offer);

      setState((prev) => ({ 
        ...prev, 
        isCallActive: true,
        isInitiating: false,
      }));
      
      console.log("✅ Call initiated successfully");
    } catch (error) {
      console.error("❌ Error starting call:", error);
      setState((prev) => ({ ...prev, isInitiating: false }));
      throw error;
    }
  }, [initializeLocalVideo, createPeerConnection, onOffer]);

  const answerCall = useCallback(
    async (offer: RTCSessionDescriptionInit) => {
      try {
        console.log("📞 Answering call with offer:", offer);
        setState((prev) => ({ ...prev, isInitiating: true }));
        
        const stream = await initializeLocalVideo();
        
        let pc = peerConnectionRef.current;
        if (!pc || pc.connectionState === "closed") {
          pc = createPeerConnection();
        }

        // Add local stream to peer connection
        console.log("Adding local tracks to peer connection");
        stream.getTracks().forEach((track) => {
          const senders = pc!.getSenders();
          const existingSender = senders.find(sender => sender.track === track);
          
          if (!existingSender) {
            console.log("Adding track:", track.kind, track.enabled);
            pc!.addTrack(track, stream);
          }
        });

        // Set remote description and create answer
        console.log("Setting remote description...");
        await pc.setRemoteDescription(offer);
        
        console.log("Creating answer...");
        const answer = await pc.createAnswer();
        
        console.log("Setting local description...");
        await pc.setLocalDescription(answer);
        
        console.log("Sending answer via WebSocket");
        onAnswer(answer);

        setState((prev) => ({ 
          ...prev, 
          isCallActive: true,
          isInitiating: false,
        }));
        
        console.log("✅ Call answered successfully");
      } catch (error) {
        console.error("❌ Error answering call:", error);
        setState((prev) => ({ ...prev, isInitiating: false }));
        throw error;
      }
    },
    [initializeLocalVideo, createPeerConnection, onAnswer]
  );

  const handleAnswer = useCallback(
    async (answer: RTCSessionDescriptionInit) => {
      if (peerConnectionRef.current) {
        try {
          console.log("📥 Handling answer:", answer);
          
          if (peerConnectionRef.current.signalingState === "have-local-offer") {
            await peerConnectionRef.current.setRemoteDescription(answer);
            console.log("✅ Answer set successfully");
          } else {
            console.warn("Ignoring answer - incorrect signaling state:", peerConnectionRef.current.signalingState);
          }
        } catch (error) {
          console.error("❌ Error handling answer:", error);
        }
      } else {
        console.warn("No peer connection available to handle answer");
      }
    },
    []
  );

  const handleIceCandidate = useCallback(
    async (candidate: RTCIceCandidateInit) => {
      if (peerConnectionRef.current) {
        try {
          console.log("🧊 Adding ICE candidate:", candidate);
          await peerConnectionRef.current.addIceCandidate(candidate);
          console.log("✅ ICE candidate added successfully");
        } catch (error) {
          console.error("❌ Error adding ICE candidate:", error);
        }
      }
    },
    []
  );

  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setState((prev) => ({ ...prev, isVideoEnabled: videoTrack.enabled }));
        console.log("Video toggled:", videoTrack.enabled);
      }
    }
  }, []);

  const toggleAudio = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setState((prev) => ({ ...prev, isAudioEnabled: audioTrack.enabled }));
        console.log("Audio toggled:", audioTrack.enabled);
      }
    }
  }, []);

  const endCall = useCallback(() => {
    console.log("🔚 Ending call...");
    
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    // Don't stop local stream here - keep it for next call
    // if (localStreamRef.current) {
    //   localStreamRef.current.getTracks().forEach((track) => {
    //     track.stop();
    //   });
    //   localStreamRef.current = null;
    // }

    setState((prev) => ({
      ...prev,
      remoteStream: null,
      isCallActive: false,
      connectionState: "new",
      isInitiating: false,
    }));

    // Clear remote video
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    console.log("✅ Call ended successfully");
  }, []);

  const resetCall = useCallback(() => {
    console.log("🔄 Resetting call state...");
    
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        track.stop();
      });
      localStreamRef.current = null;
    }

    setState({
      localStream: null,
      remoteStream: null,
      isCallActive: false,
      isVideoEnabled: true,
      isAudioEnabled: true,
      connectionState: "new",
      isInitiating: false,
    });

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    console.log("✅ Call state reset successfully");
  }, []);

  // Auto-initialize camera when component mounts
  useEffect(() => {
    initializeLocalVideo().catch(error => {
      console.error("Failed to initialize camera:", error);
    });

    return () => {
      resetCall();
    };
  }, [initializeLocalVideo, resetCall]);

  // Ensure video elements are properly connected
  useEffect(() => {
    if (state.localStream && localVideoRef.current) {
      if (localVideoRef.current.srcObject !== state.localStream) {
        localVideoRef.current.srcObject = state.localStream;
        console.log("Local video stream connected to video element");
      }
    }
  }, [state.localStream]);

  useEffect(() => {
    if (state.remoteStream && remoteVideoRef.current) {
      if (remoteVideoRef.current.srcObject !== state.remoteStream) {
        remoteVideoRef.current.srcObject = state.remoteStream;
        console.log("Remote video stream connected to video element");
      }
    }
  }, [state.remoteStream]);

  return {
    state,
    localVideoRef,
    remoteVideoRef,
    startCall,
    answerCall,
    handleAnswer,
    handleIceCandidate,
    endCall,
    resetCall,
    toggleVideo,
    toggleAudio,
  };
};
