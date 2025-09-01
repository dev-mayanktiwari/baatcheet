import { useRef, useCallback, useState, useEffect } from "react";

export interface WebRTCState {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isCallActive: boolean;
  isVideoEnabled: boolean;
  isAudioEnabled: boolean;
  connectionState: RTCPeerConnectionState;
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
  });

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  // ICE servers configuration
  const iceServers = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
    ],
  };

  const createPeerConnection = useCallback(() => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }

    const pc = new RTCPeerConnection(iceServers);
    peerConnectionRef.current = pc;

    // Handle connection state changes
    pc.onconnectionstatechange = () => {
      setState((prev) => ({ ...prev, connectionState: pc.connectionState }));

      if (
        pc.connectionState === "failed" ||
        pc.connectionState === "disconnected"
      ) {
        console.log("WebRTC connection failed or disconnected");
      }
    };

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        onIceCandidate(event.candidate);
      }
    };

    // Handle remote stream
    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      setState((prev) => ({ ...prev, remoteStream }));

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
    };

    return pc;
  }, [onIceCandidate]);

  const startLocalVideo = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      setState((prev) => ({
        ...prev,
        localStream: stream,
        isVideoEnabled: true,
        isAudioEnabled: true,
      }));

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      return stream;
    } catch (error) {
      console.error("Error accessing media devices:", error);
      throw error;
    }
  }, []);

  const stopLocalVideo = useCallback(() => {
    if (state.localStream) {
      state.localStream.getTracks().forEach((track) => track.stop());
      setState((prev) => ({ ...prev, localStream: null }));
    }

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
  }, [state.localStream]);

  const toggleVideo = useCallback(() => {
    if (state.localStream) {
      const videoTrack = state.localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setState((prev) => ({ ...prev, isVideoEnabled: videoTrack.enabled }));
      }
    }
  }, [state.localStream]);

  const toggleAudio = useCallback(() => {
    if (state.localStream) {
      const audioTrack = state.localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setState((prev) => ({ ...prev, isAudioEnabled: audioTrack.enabled }));
      }
    }
  }, [state.localStream]);

  const startCall = useCallback(async () => {
    try {
      const stream = await startLocalVideo();
      const pc = createPeerConnection();

      // Add local stream to peer connection
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      // Create and send offer
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      onOffer(offer);

      setState((prev) => ({ ...prev, isCallActive: true }));
    } catch (error) {
      console.error("Error starting call:", error);
      throw error;
    }
  }, [startLocalVideo, createPeerConnection, onOffer]);

  const answerCall = useCallback(
    async (offer: RTCSessionDescriptionInit) => {
      try {
        const stream = await startLocalVideo();
        const pc = createPeerConnection();

        // Add local stream to peer connection
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });

        // Set remote description and create answer
        await pc.setRemoteDescription(offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        onAnswer(answer);

        setState((prev) => ({ ...prev, isCallActive: true }));
      } catch (error) {
        console.error("Error answering call:", error);
        throw error;
      }
    },
    [startLocalVideo, createPeerConnection, onAnswer]
  );

  const handleAnswer = useCallback(
    async (answer: RTCSessionDescriptionInit) => {
      if (peerConnectionRef.current) {
        try {
          await peerConnectionRef.current.setRemoteDescription(answer);
        } catch (error) {
          console.error("Error handling answer:", error);
        }
      }
    },
    []
  );

  const handleIceCandidate = useCallback(
    async (candidate: RTCIceCandidateInit) => {
      if (peerConnectionRef.current) {
        try {
          await peerConnectionRef.current.addIceCandidate(candidate);
        } catch (error) {
          console.error("Error adding ICE candidate:", error);
        }
      }
    },
    []
  );

  const endCall = useCallback(() => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    stopLocalVideo();

    setState({
      localStream: null,
      remoteStream: null,
      isCallActive: false,
      isVideoEnabled: true,
      isAudioEnabled: true,
      connectionState: "new",
    });

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
  }, [stopLocalVideo]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      endCall();
    };
  }, [endCall]);

  return {
    state,
    localVideoRef,
    remoteVideoRef,
    startCall,
    answerCall,
    handleAnswer,
    handleIceCandidate,
    endCall,
    toggleVideo,
    toggleAudio,
  };
};
