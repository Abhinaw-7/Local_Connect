import { useEffect, useRef } from 'react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, MonitorUp, MonitorOff } from 'lucide-react';
import { useCall } from '../context/CallContext';

const formatDuration = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const CallModal = () => {
  const {
    callState,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    isScreenSharing,
    callDuration,
    answerCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    toggleScreenShare,
  } = useCall();

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream || null;
    }
  }, [localStream, callState.status]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream || null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream || null;
    }
  }, [remoteStream, callState.status]);

  if (callState.status === 'idle' && !callState.error) return null;

  if (callState.status === 'idle' && callState.error) {
    return (
      <div className="call-toast">
        <span>{callState.error}</span>
      </div>
    );
  }

  const { status, callType, peerUser, isPeerOnline } = callState;
  const isVideo = callType === 'video';
  const avatarLetter = peerUser?.name?.charAt(0).toUpperCase() || 'U';
  const isWaiting = status === 'calling' || status === 'ringing' || status === 'incoming';

  return (
    <div className="call-overlay">
      <div className={`call-card ${isVideo && status === 'connected' ? 'call-card-video' : ''}`}>
        {/* Remote audio element for voice calls */}
        {!isVideo && <audio ref={remoteAudioRef} autoPlay playsInline />}

        {isVideo && status === 'connected' ? (
          <div className="call-video-stage">
            <video ref={remoteVideoRef} autoPlay playsInline className="call-remote-video" />
            <video ref={localVideoRef} autoPlay playsInline muted className="call-local-video" />
            <div className="call-video-topbar">
              <span>{peerUser?.name}</span>
              <span className="call-timer">{formatDuration(callDuration)}</span>
            </div>
          </div>
        ) : (
          <div className="call-audio-stage">
            {isVideo && localStream && (
              <video ref={localVideoRef} autoPlay playsInline muted className="call-preview-video" />
            )}
            <div className={`call-avatar ${isWaiting ? 'pulsing' : ''}`}>
              {peerUser?.profilePhoto && peerUser.profilePhoto !== 'no-photo.jpg' ? (
                <img src={peerUser.profilePhoto} alt={peerUser.name} />
              ) : (
                avatarLetter
              )}
            </div>
            <h3>{peerUser?.name || 'Neighbor'}</h3>
            {peerUser?.username && <p className="call-username">@{peerUser.username}</p>}
            {(status === 'calling' || status === 'ringing') && (
              <span className={`call-presence-pill ${isPeerOnline ? 'online' : 'offline'}`}>
                {isPeerOnline ? 'Online' : 'Offline'}
              </span>
            )}
            <p className="call-status-text">
              {status === 'calling' && 'Calling...'}
              {status === 'ringing' && 'Ringing...'}
              {status === 'incoming' && `Incoming ${isVideo ? 'video' : 'voice'} call...`}
              {status === 'connected' && formatDuration(callDuration)}
            </p>
          </div>
        )}

        <div className="call-controls">
          {status === 'incoming' ? (
            <>
              <button type="button" className="call-ctrl-btn decline" onClick={rejectCall} title="Decline">
                <PhoneOff size={22} />
              </button>
              <button type="button" className="call-ctrl-btn accept" onClick={answerCall} title="Accept">
                {isVideo ? <Video size={22} /> : <Phone size={22} />}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`call-ctrl-btn neutral ${isMuted ? 'active-off' : ''}`}
                onClick={toggleMute}
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
              </button>

              {isVideo && (
                <button
                  type="button"
                  className={`call-ctrl-btn neutral ${isCameraOff ? 'active-off' : ''}`}
                  onClick={toggleCamera}
                  title={isCameraOff ? 'Turn Camera On' : 'Turn Camera Off'}
                >
                  {isCameraOff ? <VideoOff size={20} /> : <Video size={20} />}
                </button>
              )}

              {isVideo && status === 'connected' && (
                <button
                  type="button"
                  className={`call-ctrl-btn neutral ${isScreenSharing ? 'active-share' : ''}`}
                  onClick={toggleScreenShare}
                  title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
                >
                  {isScreenSharing ? <MonitorOff size={20} /> : <MonitorUp size={20} />}
                </button>
              )}

              <button type="button" className="call-ctrl-btn decline" onClick={endCall} title="End Call">
                <PhoneOff size={22} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CallModal;
