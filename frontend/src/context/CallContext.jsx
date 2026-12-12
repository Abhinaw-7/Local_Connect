import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import API from '../api';
import { useAuth } from './AuthContext';

const CallContext = createContext();

export const useCall = () => useContext(CallContext);

const getSocketUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL;
  }
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '');
  }
  return 'https://local-connect-5.onrender.com';
};

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const initialCallState = {
  status: 'idle', // 'idle' | 'calling' | 'ringing' | 'incoming' | 'connected'
  callType: 'audio', // 'audio' | 'video'
  role: null, // 'caller' | 'callee'
  peerUser: null,
  isPeerOnline: false,
  offer: null,
  error: '',
};

const playToneBurst = (frequencies, durationSec, volume = 0.06) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
    gain.connect(ctx.destination);

    frequencies.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.connect(gain);
      osc.start();
      osc.stop(ctx.currentTime + durationSec);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, durationSec * 1000 + 150);
  } catch {
    // ignore Web Audio autoplay restrictions
  }
};

export const CallProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [callState, setCallState] = useState(initialCallState);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [lastCallMessage, setLastCallMessage] = useState(null);
  const [adminWarning, setAdminWarning] = useState(null);
  const [reportAlert, setReportAlert] = useState(null);

  const socketRef = useRef(null);
  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const cameraTrackRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const callStateRef = useRef(initialCallState);
  const callDurationRef = useRef(0);
  const callLoggedRef = useRef(false);
  const ringTimeoutRef = useRef(null);
  const offerRef = useRef(null);
  const userRef = useRef(user);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    callDurationRef.current = callDuration;
  }, [callDuration]);

  const clearAdminWarning = useCallback(() => {
    setAdminWarning(null);
  }, []);

  const clearReportAlert = useCallback(() => {
    setReportAlert(null);
  }, []);

  const clearRingTimeout = useCallback(() => {
    if (ringTimeoutRef.current) {
      clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
  }, []);

  const logCallMessage = useCallback(async ({ receiverId, callType, status, duration = 0 }) => {
    if (!receiverId || callLoggedRef.current) return;
    callLoggedRef.current = true;
    try {
      const { data } = await API.post('/messages', {
        receiverId,
        content: callType === 'video' ? 'Video call' : 'Voice call',
        mediaType: 'call',
        callData: {
          callType,
          status,
          duration,
        },
      });
      setLastCallMessage(data);
    } catch (err) {
      console.error('Failed to log call message:', err);
    }
  }, []);

  const stopScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    const cameraTrack = cameraTrackRef.current;
    if (cameraTrack && peerRef.current) {
      const videoSender = peerRef.current.getSenders().find((s) => s.track?.kind === 'video');
      if (videoSender) {
        try {
          await videoSender.replaceTrack(cameraTrack);
        } catch (err) {
          console.error('Failed to restore camera track:', err);
        }
      }
    }
    if (localStreamRef.current && cameraTrack) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      const restored = new MediaStream([...audioTracks, cameraTrack]);
      localStreamRef.current = restored;
      setLocalStream(restored);
    }
    setIsScreenSharing(false);
  }, []);

  const cleanupCall = useCallback((errorMsg = '') => {
    clearRingTimeout();
    offerRef.current = null;

    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
    }
    cameraTrackRef.current = null;

    if (peerRef.current) {
      peerRef.current.onicecandidate = null;
      peerRef.current.ontrack = null;
      peerRef.current.onconnectionstatechange = null;
      peerRef.current.close();
      peerRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    pendingCandidatesRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setIsMuted(false);
    setIsCameraOff(false);
    setIsScreenSharing(false);
    setCallDuration(0);
    callDurationRef.current = 0;

    if (errorMsg) {
      setCallState({ ...initialCallState, error: errorMsg });
      setTimeout(() => {
        setCallState((prev) => (prev.status === 'idle' ? initialCallState : prev));
      }, 3000);
    } else {
      setCallState(initialCallState);
    }
  }, [clearRingTimeout]);

  // Call duration timer while connected
  useEffect(() => {
    if (callState.status !== 'connected') return undefined;
    const timer = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [callState.status]);

  // Web Audio ringtone for incoming call and ringback tone for ringing
  useEffect(() => {
    if (callState.status === 'incoming') {
      const ring = () => {
        playToneBurst([660, 880], 0.25, 0.07);
        setTimeout(() => playToneBurst([784, 988], 0.3, 0.07), 280);
      };
      ring();
      const interval = setInterval(ring, 2400);
      return () => clearInterval(interval);
    }

    if (callState.status === 'ringing') {
      const ringback = () => {
        playToneBurst([440, 480], 0.65, 0.035);
      };
      ringback();
      const interval = setInterval(ringback, 3000);
      return () => clearInterval(interval);
    }

    return undefined;
  }, [callState.status]);

  // Keep peer online status synced & auto-ring if offline peer comes online while calling
  useEffect(() => {
    const current = callStateRef.current;
    if (!current.peerUser?._id) return;

    const peerOnlineNow = onlineUsers.includes(current.peerUser._id);
    if (peerOnlineNow !== current.isPeerOnline) {
      setCallState((prev) => ({ ...prev, isPeerOnline: peerOnlineNow }));
    }

    if (
      peerOnlineNow &&
      current.role === 'caller' &&
      current.status === 'calling' &&
      offerRef.current &&
      socketRef.current &&
      userRef.current
    ) {
      socketRef.current.emit('call_user', {
        to: current.peerUser._id,
        offer: offerRef.current,
        callType: current.callType,
        caller: {
          _id: userRef.current._id,
          name: userRef.current.name,
          username: userRef.current.username,
          profilePhoto: userRef.current.profilePhoto,
        },
      });
    }
  }, [onlineUsers]);

  const createPeerConnection = useCallback((targetUserId) => {
    const peer = new RTCPeerConnection(ICE_SERVERS);
    const incomingStream = new MediaStream();
    setRemoteStream(incomingStream);

    peer.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => {
        incomingStream.addTrack(track);
      });
      setRemoteStream(new MediaStream(incomingStream.getTracks()));
    };

    peer.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('ice_candidate', {
          to: targetUserId,
          candidate: event.candidate,
        });
      }
    };

    peer.onconnectionstatechange = () => {
      if (['failed', 'disconnected', 'closed'].includes(peer.connectionState)) {
        const current = callStateRef.current;
        if (current.role === 'caller' && current.status === 'connected' && current.peerUser?._id) {
          logCallMessage({
            receiverId: current.peerUser._id,
            callType: current.callType,
            status: 'ended',
            duration: callDurationRef.current,
          });
        }
        cleanupCall();
      }
    };

    peerRef.current = peer;
    return peer;
  }, [cleanupCall, logCallMessage]);

  const flushPendingCandidates = async (peer) => {
    while (pendingCandidatesRef.current.length > 0) {
      const candidate = pendingCandidatesRef.current.shift();
      try {
        await peer.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error('Error adding queued ICE candidate:', err);
      }
    }
  };

  useEffect(() => {
    if (!user?._id) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
      }
      setOnlineUsers([]);
      setAdminWarning(null);
      setReportAlert(null);
      cleanupCall();
      return undefined;
    }

    const newSocket = io(getSocketUrl(), {
      transports: ['websocket', 'polling'],
    });
    socketRef.current = newSocket;
    setSocket(newSocket);

    newSocket.on('connect', () => {
      newSocket.emit('register', user._id);
    });

    newSocket.on('online_users', (users) => {
      setOnlineUsers(users || []);
    });

    newSocket.on('incoming_call', ({ from, caller, offer, callType }) => {
      if (callStateRef.current.status !== 'idle') {
        newSocket.emit('reject_call', { to: from, reason: 'busy' });
        return;
      }
      callLoggedRef.current = false;
      setCallState({
        status: 'incoming',
        callType: callType || 'audio',
        role: 'callee',
        peerUser: caller || { _id: from, name: 'User' },
        isPeerOnline: true,
        offer,
        error: '',
      });
    });

    newSocket.on('call_ringing', () => {
      setCallState((prev) => {
        if (prev.status === 'calling' || prev.status === 'ringing') {
          return { ...prev, status: 'ringing', isPeerOnline: true };
        }
        return prev;
      });
    });

    newSocket.on('call_offline', () => {
      setCallState((prev) => {
        if (prev.status === 'calling' || prev.status === 'ringing') {
          return { ...prev, status: 'calling', isPeerOnline: false };
        }
        return prev;
      });
    });

    newSocket.on('call_answered', async ({ answer }) => {
      try {
        if (!peerRef.current) return;
        clearRingTimeout();
        await peerRef.current.setRemoteDescription(new RTCSessionDescription(answer));
        await flushPendingCandidates(peerRef.current);
        setCallState((prev) => ({ ...prev, status: 'connected', isPeerOnline: true }));
      } catch (err) {
        console.error('Error handling call_answered:', err);
        cleanupCall('Failed to connect call.');
      }
    });

    newSocket.on('ice_candidate', async ({ candidate }) => {
      if (!candidate) return;
      if (peerRef.current && peerRef.current.remoteDescription) {
        try {
          await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error('Error adding ICE candidate:', err);
        }
      } else {
        pendingCandidatesRef.current.push(candidate);
      }
    });

    newSocket.on('call_rejected', ({ reason }) => {
      const current = callStateRef.current;
      if (current.role === 'caller' && current.peerUser?._id) {
        logCallMessage({
          receiverId: current.peerUser._id,
          callType: current.callType,
          status: reason === 'busy' ? 'busy' : 'declined',
          duration: 0,
        });
      }
      const message = reason === 'busy' ? 'User is busy on another call.' : 'Call was declined.';
      cleanupCall(message);
    });

    newSocket.on('call_ended', () => {
      const current = callStateRef.current;
      if (current.role === 'caller' && current.status === 'connected' && current.peerUser?._id) {
        logCallMessage({
          receiverId: current.peerUser._id,
          callType: current.callType,
          status: 'ended',
          duration: callDurationRef.current,
        });
      }
      cleanupCall();
    });

    newSocket.on('admin_warning', (payload) => {
      if (!payload) return;
      if (payload.recipientId && payload.recipientId !== user._id) return;
      setAdminWarning(payload);
      window.dispatchEvent(new Event('localconnect:notifications-updated'));
    });

    newSocket.on('report_alert', (payload) => {
      if (!payload) return;
      if (payload.recipientId && payload.recipientId !== user._id) return;
      setReportAlert(payload);
      window.dispatchEvent(new Event('localconnect:notifications-updated'));
    });

    newSocket.on('account_banned', (payload) => {
      const msg = payload?.message || 'Your account has been banned from LocalConnect.';
      sessionStorage.setItem('lc_ban_notice', msg);
      cleanupCall();
      window.dispatchEvent(new CustomEvent('localconnect:banned', { detail: msg }));
    });

    return () => {
      newSocket.disconnect();
      socketRef.current = null;
      setSocket(null);
    };
  }, [user?._id, cleanupCall, clearRingTimeout, logCallMessage]);

  const startCall = async (targetUser, callType = 'audio') => {
    if (!targetUser?._id || !socketRef.current) return;
    if (callStateRef.current.status !== 'idle') return;

    callLoggedRef.current = false;
    const targetOnline = onlineUsers.includes(targetUser._id);

    try {
      const constraints = {
        audio: true,
        video: callType === 'video' ? { facingMode: 'user' } : false,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      cameraTrackRef.current = stream.getVideoTracks()[0] || null;
      setLocalStream(stream);
      setIsMuted(false);
      setIsCameraOff(false);
      setIsScreenSharing(false);

      setCallState({
        status: targetOnline ? 'ringing' : 'calling',
        callType,
        role: 'caller',
        peerUser: targetUser,
        isPeerOnline: targetOnline,
        offer: null,
        error: '',
      });

      const peer = createPeerConnection(targetUser._id);
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      offerRef.current = offer;

      socketRef.current.emit('call_user', {
        to: targetUser._id,
        offer,
        callType,
        caller: {
          _id: user._id,
          name: user.name,
          username: user.username,
          profilePhoto: user.profilePhoto,
        },
      });

      clearRingTimeout();
      ringTimeoutRef.current = setTimeout(() => {
        const current = callStateRef.current;
        if (current.status === 'calling' || current.status === 'ringing') {
          logCallMessage({
            receiverId: targetUser._id,
            callType,
            status: current.isPeerOnline ? 'missed' : 'offline',
            duration: 0,
          });
          socketRef.current?.emit('end_call', { to: targetUser._id });
          cleanupCall(current.isPeerOnline ? 'No answer.' : 'User is offline.');
        }
      }, 30000);
    } catch (err) {
      console.error('Failed to start call:', err);
      cleanupCall('Could not access microphone/camera. Please allow permissions.');
    }
  };

  const answerCall = async () => {
    const { peerUser, offer, callType } = callStateRef.current;
    if (!peerUser?._id || !offer || !socketRef.current) return;

    try {
      const constraints = {
        audio: true,
        video: callType === 'video' ? { facingMode: 'user' } : false,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      cameraTrackRef.current = stream.getVideoTracks()[0] || null;
      setLocalStream(stream);
      setIsMuted(false);
      setIsCameraOff(false);
      setIsScreenSharing(false);

      const peer = createPeerConnection(peerUser._id);
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));

      await peer.setRemoteDescription(new RTCSessionDescription(offer));
      await flushPendingCandidates(peer);

      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);

      socketRef.current.emit('answer_call', {
        to: peerUser._id,
        answer,
      });

      setCallState((prev) => ({ ...prev, status: 'connected', isPeerOnline: true }));
    } catch (err) {
      console.error('Failed to answer call:', err);
      socketRef.current.emit('reject_call', { to: peerUser._id, reason: 'failed' });
      cleanupCall('Could not access microphone/camera.');
    }
  };

  const rejectCall = () => {
    const { peerUser } = callStateRef.current;
    if (peerUser?._id && socketRef.current) {
      socketRef.current.emit('reject_call', { to: peerUser._id, reason: 'declined' });
    }
    cleanupCall();
  };

  const endCall = () => {
    const current = callStateRef.current;
    const duration = callDurationRef.current;

    if (current.peerUser?._id && socketRef.current) {
      socketRef.current.emit('end_call', { to: current.peerUser._id });
    }

    if (current.role === 'caller' && current.peerUser?._id) {
      let logStatus = 'missed';
      if (current.status === 'connected') {
        logStatus = 'ended';
      } else if (current.status === 'calling' || !current.isPeerOnline) {
        logStatus = 'offline';
      }
      logCallMessage({
        receiverId: current.peerUser._id,
        callType: current.callType,
        status: logStatus,
        duration: current.status === 'connected' ? duration : 0,
      });
    }

    cleanupCall();
  };

  const toggleMute = () => {
    if (!localStreamRef.current) return;
    const nextMuted = !isMuted;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  };

  const toggleCamera = () => {
    if (!localStreamRef.current) return;
    const nextOff = !isCameraOff;
    localStreamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  };

  const toggleScreenShare = async () => {
    if (callStateRef.current.status !== 'connected' || callStateRef.current.callType !== 'video') {
      return;
    }

    if (isScreenSharing) {
      await stopScreenShare();
      return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = screenStream.getVideoTracks()[0];
      if (!screenTrack || !peerRef.current) return;

      screenStreamRef.current = screenStream;
      const videoSender = peerRef.current.getSenders().find((s) => s.track?.kind === 'video');
      if (videoSender) {
        await videoSender.replaceTrack(screenTrack);
      }

      const audioTracks = localStreamRef.current ? localStreamRef.current.getAudioTracks() : [];
      const combined = new MediaStream([...audioTracks, screenTrack]);
      localStreamRef.current = combined;
      setLocalStream(combined);
      setIsScreenSharing(true);

      screenTrack.onended = () => {
        stopScreenShare();
      };
    } catch (err) {
      console.error('Screen share cancelled or failed:', err);
    }
  };

  return (
    <CallContext.Provider
      value={{
        socket,
        onlineUsers,
        callState,
        localStream,
        remoteStream,
        isMuted,
        isCameraOff,
        isScreenSharing,
        callDuration,
        lastCallMessage,
        adminWarning,
        clearAdminWarning,
        reportAlert,
        clearReportAlert,
        startCall,
        answerCall,
        rejectCall,
        endCall,
        toggleMute,
        toggleCamera,
        toggleScreenShare,
      }}
    >
      {children}
    </CallContext.Provider>
  );
};
