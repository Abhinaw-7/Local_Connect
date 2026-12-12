import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Send,
  MessageCircle,
  ChevronLeft,
  Search,
  Image as ImageIcon,
  Music,
  Film,
  Mic,
  Square,
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Video,
  X,
  Loader2,
  Trash2,
  Ban,
  MoreVertical,
  User,
  Plus,
  Smile,
  Check,
  CheckCheck,
  Reply,
  SmilePlus,
  ShieldBan,
  Play,
  Pause,
  Download,
  Volume2,
  MapPin,
  ShoppingBag,
  IndianRupee,
} from 'lucide-react';
import API from '../api';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import ErrorBanner from '../components/ErrorBanner';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

const formatLastSeen = (dateStr) => {
  if (!dateStr) return 'Offline';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return 'Offline';

  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `last seen today at ${time}`;
  if (isYesterday) return `last seen yesterday at ${time}`;
  return `last seen ${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${time}`;
};

const formatReplySnippet = (replyMsg) => {
  if (!replyMsg) return '';
  if (replyMsg.deletedForEveryone) return '🚫 Message deleted';
  if (replyMsg.content) return replyMsg.content;
  if (replyMsg.mediaType === 'image') return '📷 Photo';
  if (replyMsg.mediaType === 'audio') return '🎵 Audio';
  if (replyMsg.mediaType === 'video') return '🎬 Video';
  if (replyMsg.mediaType === 'call') return '📞 Call';
  if (replyMsg.mediaType === 'post') return '📌 Shared post';
  if (replyMsg.mediaType === 'item') return '🛍️ Shared listing';
  if (replyMsg.mediaType === 'location') return '📍 Location';
  return 'Message';
};

const resolveMessageMediaType = (msg) => {
  const url = (msg?.mediaUrl || '').split('?')[0].toLowerCase();
  if (/\.(mp3|m4a|wav|ogg|aac|flac|opus)$/.test(url) || /\/voice_/.test(url)) {
    return 'audio';
  }
  if (/\.(mp4|mov|avi|mkv|m4v)$/.test(url)) {
    return 'video';
  }
  if (/\.(jpg|jpeg|png|gif|webp|bmp|svg)$/.test(url)) {
    return 'image';
  }
  return msg?.mediaType || 'none';
};

const ChatAudioPlayer = ({ src }) => {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioError, setAudioError] = useState('');

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioError('');
  }, [src]);

  const togglePlay = async (e) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError('');

    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }

    try {
      await audio.play();
      setPlaying(true);
    } catch (err) {
      console.error('Audio playback failed:', err);
      setAudioError('Unable to play audio');
      setPlaying(false);
    }
  };

  const handleSeek = (e) => {
    const nextTime = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  return (
    <div className="chat-audio-player" onClick={(e) => e.stopPropagation()}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onError={() => {
          setPlaying(false);
          setAudioError('Audio file unavailable');
        }}
      />
      <button type="button" className="chat-audio-play-btn" onClick={togglePlay} title={playing ? 'Pause' : 'Play'}>
        {playing ? <Pause size={15} /> : <Play size={15} />}
      </button>
      <div className="chat-audio-track">
        <input
          type="range"
          min={0}
          max={duration || 0}
          step="0.1"
          value={currentTime}
          onChange={handleSeek}
          disabled={!duration}
          className="chat-audio-slider"
        />
        <div className="chat-audio-times">
          <span>{formatDuration(Math.floor(currentTime))}</span>
          <span>{duration ? formatDuration(Math.floor(duration)) : <Volume2 size={11} />}</span>
        </div>
        {audioError && <span className="chat-audio-error">{audioError}</span>}
      </div>
    </div>
  );
};

const groupReactions = (reactions = [], currentUserId) => {
  const map = new Map();
  reactions.forEach((r) => {
    const uid = typeof r.user === 'object' ? r.user?._id : r.user;
    if (!map.has(r.emoji)) {
      map.set(r.emoji, { emoji: r.emoji, count: 0, reactedByMe: false });
    }
    const entry = map.get(r.emoji);
    entry.count += 1;
    if (uid === currentUserId) entry.reactedByMe = true;
  });
  return Array.from(map.values());
};

const EMOJI_CATEGORIES = [
  {
    id: 'smileys',
    label: '😊',
    title: 'Smileys',
    emojis: [
      '😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😌',
      '😍', '🥰', '😘', '😋', '😛', '😜', '🤪', '😎', '🥳', '🤩', '🥺', '😢',
      '😭', '😤', '😠', '😡', '🤯', '😱', '😴', '🤔', '🤗', '🤭', '🤫', '🙄',
    ],
  },
  {
    id: 'gestures',
    label: '👍',
    title: 'Gestures & Hearts',
    emojis: [
      '👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '👏', '🙌', '🙏', '🤝', '💪',
      '👋', '🤚', '✋', '🫶', '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍',
      '💔', '💯', '🔥', '✨', '⭐', '🎉', '🎊', '💐',
    ],
  },
  {
    id: 'daily',
    label: '☕',
    title: 'Daily & Media',
    emojis: [
      '☕', '🍕', '🍔', '🍟', '🎂', '🍦', '🍫', '🍿', '🏠', '🏡', '📍', '🚗',
      '🚲', '📷', '🎥', '🎵', '📞', '💬', '🛒', '📦', '🎁', '💡', '🔔', '✅',
      '❌', '⚡', '🌞', '🌙', '🌧️', '🌈', '🐶', '🐱',
    ],
  },
];

const formatDuration = (seconds = 0) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const getCallSubtitle = (callData, isSent) => {
  const status = callData?.status || 'missed';
  if (status === 'ended') {
    return callData?.duration > 0 ? `Connected · ${formatDuration(callData.duration)}` : 'Connected';
  }
  if (status === 'offline') {
    return isSent ? 'User was offline' : 'Missed call (while offline)';
  }
  if (status === 'declined') {
    return isSent ? 'Call declined' : 'You declined';
  }
  if (status === 'busy') {
    return 'User busy';
  }
  return isSent ? 'No answer' : 'Missed call';
};

const formatPreviewLabel = (lastMessage, currentUserId) => {
  if (!lastMessage) return '';
  if (lastMessage.deletedForEveryone) return '🚫 This message was deleted';
  if (lastMessage.mediaType === 'call') {
    const isVideo = lastMessage.callData?.callType === 'video';
    const senderId =
      typeof lastMessage.sender === 'object' ? lastMessage.sender?._id : lastMessage.sender;
    const isSent = senderId === currentUserId;
    const prefix = isVideo ? '📹 Video call' : '📞 Voice call';
    return `${prefix} · ${getCallSubtitle(lastMessage.callData, isSent)}`;
  }
  if (lastMessage.content) return lastMessage.content;
  if (lastMessage.mediaType === 'post') return '📌 Shared a post';
  if (lastMessage.mediaType === 'item') return '🛍️ Shared a listing';
  if (lastMessage.mediaType === 'location') return '📍 Shared a location';
  if (lastMessage.mediaType === 'image') return '📷 Photo';
  if (lastMessage.mediaType === 'audio') return '🎵 Audio';
  if (lastMessage.mediaType === 'video') return '🎬 Video';
  return '';
};

const formatRecordingTime = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const Messages = () => {
  const { user: currentUser } = useAuth();
  const { socket, onlineUsers, startCall, callState, lastCallMessage } = useCall();
  const location = useLocation();
  const navigate = useNavigate();

  const queryParams = new URLSearchParams(location.search);
  const targetUserId = queryParams.get('user');
  const targetUserName = queryParams.get('name');
  const targetUserUsername = queryParams.get('username');

  const [conversations, setConversations] = useState([]);
  const [callLogs, setCallLogs] = useState([]);
  const [directoryResults, setDirectoryResults] = useState([]);
  const [sidebarTab, setSidebarTab] = useState('chats'); // 'chats' | 'calls'
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingCalls, setLoadingCalls] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState('');
  const [pendingMedia, setPendingMedia] = useState(null); // { file, type, previewUrl }
  const [chatError, setChatError] = useState('');
  const [listError, setListError] = useState('');
  const [deleteTargetMsg, setDeleteTargetMsg] = useState(null); // { msg, isSent }
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showClearCallsConfirm, setShowClearCallsConfirm] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [activeEmojiTab, setActiveEmojiTab] = useState('smileys');
  const [typingUsers, setTypingUsers] = useState([]);
  const [replyingTo, setReplyingTo] = useState(null);
  const [activeReactMsgId, setActiveReactMsgId] = useState(null);
  const [lightboxMedia, setLightboxMedia] = useState(null); // { url, caption }
  const [sharedPostPreview, setSharedPostPreview] = useState(null);
  const [peerInfo, setPeerInfo] = useState({
    lastSeen: null,
    isBlockedByMe: false,
    hasBlockedMe: false,
  });
  const [recentEmojis, setRecentEmojis] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('localconnect_recent_emojis'));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [deleting, setDeleting] = useState(false);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const scrollRef = useRef(null);
  const headerMenuRef = useRef(null);
  const attachMenuRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const messageInputRef = useRef(null);
  const messagesPageRef = useRef(null);
  const isResizingRef = useRef(false);
  const typingTimeoutRef = useRef(null);
  const selectedUserRef = useRef(null);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
    document.body.classList.toggle('mobile-chat-open', Boolean(selectedUser));
    return () => {
      document.body.classList.remove('mobile-chat-open');
    };
  }, [selectedUser]);

  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = Number(localStorage.getItem('localconnect_chat_sidebar_width'));
    return saved >= 240 && saved <= 540 ? saved : 340;
  });
  const imageInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordingStreamRef = useRef(null);
  const recordingChunksRef = useRef([]);
  const cancelRecordingRef = useRef(false);
  const pendingMediaRef = useRef(null);

  useEffect(() => {
    pendingMediaRef.current = pendingMedia;
  }, [pendingMedia]);

  useEffect(() => {
    fetchConversations();
    fetchCallLogs();
  }, []);

  useEffect(() => {
    if (sidebarTab !== 'chats' || !search.trim()) {
      setDirectoryResults([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await API.get('/auth/users', { params: { search: search.trim() } });
        setDirectoryResults(data || []);
      } catch {
        setDirectoryResults([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search, sidebarTab]);

  useEffect(() => {
    if (targetUserId) {
      setSelectedUser({ _id: targetUserId, name: targetUserName, username: targetUserUsername });
      fetchMessages(targetUserId);
      fetchPeerInfo(targetUserId);
      markAsRead(targetUserId);
    }
  }, [targetUserId]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightboxMedia(null);
        setSharedPostPreview(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close dropdown menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(e.target)) {
        setShowHeaderMenu(false);
      }
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target)) {
        setShowAttachMenu(false);
      }
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target)) {
        setShowEmojiPicker(false);
      }
      if (!e.target.closest?.('.msg-react-wrap')) {
        setActiveReactMsgId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Cleanup preview URL & any active recording on unmount
  useEffect(() => {
    return () => {
      if (pendingMediaRef.current?.previewUrl) {
        URL.revokeObjectURL(pendingMediaRef.current.previewUrl);
      }
      if (recordingStreamRef.current) {
        recordingStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Recording timer
  useEffect(() => {
    if (!isRecording) return undefined;
    const timer = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  // Listen for incoming real-time messages
  useEffect(() => {
    if (!socket) return undefined;

    const handleReceiveMessage = (incoming) => {
      const senderId = typeof incoming.sender === 'object' ? incoming.sender?._id : incoming.sender;
      const receiverId = typeof incoming.receiver === 'object' ? incoming.receiver?._id : incoming.receiver;
      const openUser = selectedUserRef.current;

      if (
        openUser &&
        (senderId === openUser._id || receiverId === openUser._id)
      ) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === incoming._id)) return prev;
          return [...prev, incoming];
        });
        if (senderId === openUser._id) {
          markAsRead(openUser._id);
        }
      }
      fetchConversations();
      if (incoming.mediaType === 'call') {
        fetchCallLogs();
      }
    };

    const handleMessageDeleted = ({ messageId, mode }) => {
      if (mode === 'everyone') {
        setMessages((prev) =>
          prev.map((m) =>
            m._id === messageId
              ? {
                  ...m,
                  deletedForEveryone: true,
                  content: '',
                  mediaUrl: '',
                  mediaType: 'none',
                  callData: undefined,
                  reactions: [],
                }
              : m
          )
        );
        fetchConversations();
        fetchCallLogs();
      }
    };

    const handleMessagesRead = ({ by }) => {
      if (selectedUserRef.current?._id === by) {
        setMessages((prev) => prev.map((m) => ({ ...m, read: true, delivered: true })));
      }
      fetchConversations();
    };

    const handleMessagesDelivered = ({ to }) => {
      if (selectedUserRef.current?._id === to) {
        setMessages((prev) => prev.map((m) => ({ ...m, delivered: true })));
      }
    };

    const handleMessageReacted = ({ messageId, reactions }) => {
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, reactions } : m))
      );
    };

    const handleUserTyping = ({ from }) => {
      if (!from) return;
      setTypingUsers((prev) => (prev.includes(from) ? prev : [...prev, from]));
    };

    const handleUserStopTyping = ({ from }) => {
      if (!from) return;
      setTypingUsers((prev) => prev.filter((id) => id !== from));
    };

    const handleUserLastSeen = ({ userId, lastSeen }) => {
      if (selectedUserRef.current?._id === userId) {
        setPeerInfo((prev) => ({ ...prev, lastSeen }));
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.user?._id === userId ? { ...c, user: { ...c.user, lastSeen } } : c
        )
      );
    };

    const handleBlockUpdated = ({ by, blocked }) => {
      if (selectedUserRef.current?._id === by) {
        setPeerInfo((prev) => ({ ...prev, hasBlockedMe: blocked }));
      }
    };

    socket.on('receive_message', handleReceiveMessage);
    socket.on('message_deleted', handleMessageDeleted);
    socket.on('messages_read', handleMessagesRead);
    socket.on('messages_delivered', handleMessagesDelivered);
    socket.on('message_reacted', handleMessageReacted);
    socket.on('user_typing', handleUserTyping);
    socket.on('user_stop_typing', handleUserStopTyping);
    socket.on('user_last_seen', handleUserLastSeen);
    socket.on('block_updated', handleBlockUpdated);

    return () => {
      socket.off('receive_message', handleReceiveMessage);
      socket.off('message_deleted', handleMessageDeleted);
      socket.off('messages_read', handleMessagesRead);
      socket.off('messages_delivered', handleMessagesDelivered);
      socket.off('message_reacted', handleMessageReacted);
      socket.off('user_typing', handleUserTyping);
      socket.off('user_stop_typing', handleUserStopTyping);
      socket.off('user_last_seen', handleUserLastSeen);
      socket.off('block_updated', handleBlockUpdated);
    };
  }, [socket]);

  // Append newly logged call message immediately for the caller
  useEffect(() => {
    if (!lastCallMessage) return;
    const senderId =
      typeof lastCallMessage.sender === 'object'
        ? lastCallMessage.sender?._id
        : lastCallMessage.sender;
    const receiverId =
      typeof lastCallMessage.receiver === 'object'
        ? lastCallMessage.receiver?._id
        : lastCallMessage.receiver;

    if (selectedUser && (senderId === selectedUser._id || receiverId === selectedUser._id)) {
      setMessages((prev) => {
        if (prev.some((m) => m._id === lastCallMessage._id)) return prev;
        return [...prev, lastCallMessage];
      });
    }
    fetchConversations();
    fetchCallLogs();
  }, [lastCallMessage, selectedUser?._id]);

  const fetchConversations = async () => {
    setListError('');
    try {
      const { data } = await API.get('/messages/conversations/all');
      setConversations(data);
    } catch (err) {
      console.error(err);
      setListError(err.friendlyMessage || 'Could not load conversations.');
    } finally {
      setLoading(false);
    }
  };

  const fetchCallLogs = async () => {
    try {
      const { data } = await API.get('/messages/calls/all');
      setCallLogs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingCalls(false);
    }
  };

  const fetchMessages = async (userId) => {
    setLoadingMessages(true);
    setChatError('');
    try {
      const { data } = await API.get(`/messages/${userId}`);
      setMessages(data);
    } catch (err) {
      console.error(err);
      setChatError(err.friendlyMessage || 'Failed to load messages. Please try again.');
    } finally {
      setLoadingMessages(false);
    }
  };

  const markAsRead = async (userId) => {
    if (!userId) return;
    try {
      await API.put(`/messages/read/${userId}`);
      setConversations((prev) =>
        prev.map((c) => (c.user?._id === userId ? { ...c, unreadCount: 0 } : c))
      );
      window.dispatchEvent(new Event('localconnect:messages-read'));
    } catch (err) {
      console.error(err);
    }
  };

  const fetchPeerInfo = async (userId) => {
    if (!userId) return;
    try {
      const { data } = await API.get(`/messages/peer/${userId}`);
      setPeerInfo(data);
    } catch (err) {
      console.error(err);
    }
  };

  const openConversation = (userObj) => {
    if (!userObj?._id) return;
    if (selectedUser?._id && socket) {
      socket.emit('stop_typing', { to: selectedUser._id });
    }
    setSelectedUser(userObj);
    clearPendingMedia();
    setReplyingTo(null);
    setActiveReactMsgId(null);
    setChatError('');
    setShowHeaderMenu(false);
    setShowAttachMenu(false);
    setShowEmojiPicker(false);
    setPeerInfo({ lastSeen: userObj.lastSeen || null, isBlockedByMe: false, hasBlockedMe: false });
    fetchMessages(userObj._id);
    fetchPeerInfo(userObj._id);
    markAsRead(userObj._id);
  };

  const clearPendingMedia = () => {
    if (pendingMedia?.previewUrl) {
      URL.revokeObjectURL(pendingMedia.previewUrl);
    }
    setPendingMedia(null);
  };

  const handleFileSelect = (e, forcedType) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      setChatError('File size must be under 50MB.');
      return;
    }

    setChatError('');
    clearPendingMedia();
    const previewUrl = URL.createObjectURL(file);
    setPendingMedia({ file, type: forcedType, previewUrl });
  };

  const startVoiceRecording = async () => {
    if (isRecording) return;
    setChatError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordingStreamRef.current = stream;
      recordingChunksRef.current = [];
      cancelRecordingRef.current = false;

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordingChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recordingStreamRef.current = null;
        setIsRecording(false);
        setRecordingSeconds(0);

        if (cancelRecordingRef.current || recordingChunksRef.current.length === 0) {
          return;
        }

        const mimeType = recorder.mimeType || 'audio/webm';
        const ext = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'm4a' : 'webm';
        const blob = new Blob(recordingChunksRef.current, { type: mimeType });
        const file = new File([blob], `voice_${Date.now()}.${ext}`, { type: mimeType });

        clearPendingMedia();
        const previewUrl = URL.createObjectURL(blob);
        setPendingMedia({ file, type: 'audio', previewUrl });
      };

      recorder.start();
      setRecordingSeconds(0);
      setIsRecording(true);
    } catch (err) {
      console.error('Microphone error:', err);
      setChatError('Could not access microphone. Please allow microphone permissions.');
    }
  };

  const stopVoiceRecording = (cancel = false) => {
    cancelRecordingRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleInsertEmoji = (emoji) => {
    const input = messageInputRef.current;
    if (input && typeof input.selectionStart === 'number') {
      const start = input.selectionStart;
      const end = input.selectionEnd;
      const updated = newMessage.slice(0, start) + emoji + newMessage.slice(end);
      setNewMessage(updated);
      requestAnimationFrame(() => {
        input.focus();
        const cursorPos = start + emoji.length;
        input.setSelectionRange(cursorPos, cursorPos);
      });
    } else {
      setNewMessage((prev) => prev + emoji);
    }

    setRecentEmojis((prev) => {
      const next = [emoji, ...prev.filter((e) => e !== emoji)].slice(0, 12);
      try {
        localStorage.setItem('localconnect_recent_emojis', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if ((!newMessage.trim() && !pendingMedia) || !selectedUser || sending) return;

    setShowEmojiPicker(false);
    setShowAttachMenu(false);
    setSending(true);
    setChatError('');
    try {
      let mediaUrl = '';
      let mediaType = 'none';

      if (pendingMedia?.file) {
        const formData = new FormData();
        formData.append('media', pendingMedia.file);
        const uploadRes = await API.post('/upload/media', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        mediaUrl = uploadRes.data.url;
        mediaType = uploadRes.data.mediaType || pendingMedia.type;
      }

      const { data } = await API.post('/messages', {
        receiverId: selectedUser._id,
        content: newMessage.trim(),
        mediaUrl,
        mediaType,
        replyTo: replyingTo?._id || null,
      });

      if (socket) {
        socket.emit('stop_typing', { to: selectedUser._id });
      }
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      setMessages((prev) => [...prev, data]);
      setNewMessage('');
      setReplyingTo(null);
      clearPendingMedia();
      fetchConversations();
    } catch (err) {
      console.error(err);
      setChatError(err.response?.data?.message || 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleTypingChange = (value) => {
    setNewMessage(value);
    if (!socket || !selectedUser?._id) return;

    if (value.trim()) {
      socket.emit('typing', { to: selectedUser._id });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('stop_typing', { to: selectedUser._id });
      }, 1800);
    } else {
      socket.emit('stop_typing', { to: selectedUser._id });
    }
  };

  const handleReactMessage = async (messageId, emoji) => {
    setActiveReactMsgId(null);
    try {
      const { data } = await API.post(`/messages/${messageId}/react`, { emoji });
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, reactions: data.reactions } : m))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleBlock = async () => {
    if (!selectedUser?._id) return;
    setShowHeaderMenu(false);
    try {
      const { data } = await API.post(`/messages/block/${selectedUser._id}`);
      setPeerInfo((prev) => ({ ...prev, isBlockedByMe: data.blocked }));
    } catch (err) {
      console.error(err);
      setChatError(err.response?.data?.message || 'Failed to update block status.');
    }
  };

  const handleClearCallLogs = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await API.delete('/messages/calls/clear');
      setCallLogs([]);
      setShowClearCallsConfirm(false);
      fetchConversations();
    } catch (err) {
      console.error(err);
      setChatError('Failed to clear call logs.');
    } finally {
      setDeleting(false);
    }
  };

  const handleShareLocation = async () => {
    if (!selectedUser?._id || sending) return;
    setSending(true);
    setChatError('');

    const sendLoc = async (locPayload) => {
      try {
        const { data } = await API.post('/messages', {
          receiverId: selectedUser._id,
          content: locPayload.label || 'Shared location',
          mediaType: 'location',
          locationData: locPayload,
        });
        setMessages((prev) => [...prev, data]);
        fetchConversations();
      } catch (err) {
        setChatError(err.response?.data?.message || 'Failed to share location.');
      } finally {
        setSending(false);
      }
    };

    const fallbackLabel = [
      currentUser?.location?.area,
      currentUser?.location?.city,
      currentUser?.location?.pincode ? `PIN ${currentUser.location.pincode}` : '',
    ]
      .filter(Boolean)
      .join(', ');

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          sendLoc({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            label: fallbackLabel || 'Live GPS Location',
          });
        },
        () => {
          if (fallbackLabel) {
            sendLoc({ lat: null, lng: null, label: fallbackLabel });
          } else {
            setChatError('Location permission denied and no saved city/pincode found.');
            setSending(false);
          }
        },
        { timeout: 6000 }
      );
    } else if (fallbackLabel) {
      await sendLoc({ lat: null, lng: null, label: fallbackLabel });
    } else {
      setChatError('Geolocation is not supported in this browser.');
      setSending(false);
    }
  };

  const handleDeleteSingleMessage = async (mode) => {
    if (!deleteTargetMsg?.msg?._id || deleting) return;
    setDeleting(true);
    setChatError('');
    try {
      const messageId = deleteTargetMsg.msg._id;
      await API.delete(`/messages/${messageId}`, { data: { mode } });

      if (mode === 'everyone') {
        setMessages((prev) =>
          prev.map((m) =>
            m._id === messageId
              ? {
                  ...m,
                  deletedForEveryone: true,
                  content: '',
                  mediaUrl: '',
                  mediaType: 'none',
                  callData: undefined,
                }
              : m
          )
        );
      } else {
        setMessages((prev) => prev.filter((m) => m._id !== messageId));
      }

      setDeleteTargetMsg(null);
      fetchConversations();
      fetchCallLogs();
    } catch (err) {
      console.error(err);
      setChatError(err.response?.data?.message || 'Failed to delete message.');
    } finally {
      setDeleting(false);
    }
  };

  const handleClearChat = async () => {
    if (!selectedUser?._id || deleting) return;
    setDeleting(true);
    setChatError('');
    try {
      await API.delete(`/messages/conversation/${selectedUser._id}`);
      setMessages([]);
      setShowClearConfirm(false);
      fetchConversations();
      fetchCallLogs();
      window.dispatchEvent(new Event('localconnect:messages-read'));
    } catch (err) {
      console.error(err);
      setChatError(err.response?.data?.message || 'Failed to clear chat history.');
    } finally {
      setDeleting(false);
    }
  };

  // Resizable sidebar drag handlers (WhatsApp-style adjustable split)
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizingRef.current || !messagesPageRef.current) return;
      const rect = messagesPageRef.current.getBoundingClientRect();
      const railOffset = 58;
      const nextWidth = Math.min(
        Math.max(e.clientX - rect.left - railOffset, 240),
        Math.min(540, rect.width * 0.55)
      );
      setSidebarWidth(Math.round(nextWidth));
    };

    const handleMouseUp = () => {
      if (!isResizingRef.current) return;
      isResizingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setSidebarWidth((current) => {
        try {
          localStorage.setItem('localconnect_chat_sidebar_width', String(current));
        } catch {
          // ignore storage errors
        }
        return current;
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const startResizingSidebar = (e) => {
    e.preventDefault();
    isResizingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const resetSidebarWidth = () => {
    setSidebarWidth(340);
    try {
      localStorage.setItem('localconnect_chat_sidebar_width', '340');
    } catch {
      // ignore
    }
  };

  const filteredConversations = conversations.filter(
    (conv) =>
      conv.user?.name?.toLowerCase().includes(search.toLowerCase()) ||
      conv.user?.username?.toLowerCase().includes(search.toLowerCase())
  );

  const existingChatIds = new Set(conversations.map((c) => c.user?._id).filter(Boolean));
  const newPeopleMatches = search.trim()
    ? directoryResults.filter((u) => !existingChatIds.has(u._id))
    : [];

  const filteredCallLogs = callLogs.filter((call) => {
    const senderId = typeof call.sender === 'object' ? call.sender?._id : call.sender;
    const isSent = senderId === currentUser?._id;
    const otherUser = isSent ? call.receiver : call.sender;
    return (
      otherUser?.name?.toLowerCase().includes(search.toLowerCase()) ||
      otherUser?.username?.toLowerCase().includes(search.toLowerCase())
    );
  });

  const isSelectedOnline = selectedUser?._id && onlineUsers.includes(selectedUser._id);
  const isSelectedTyping = selectedUser?._id && typingUsers.includes(selectedUser._id);
  const isChatBlocked = peerInfo.isBlockedByMe || peerInfo.hasBlockedMe;
  const canCall = selectedUser && callState.status === 'idle' && !isChatBlocked;
  const totalUnread = conversations.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);

  return (
    <div
      ref={messagesPageRef}
      className="messages-page"
      style={{ '--sidebar-width': `${sidebarWidth}px` }}
    >
      {/* Far-left WhatsApp-style Navigation Rail */}
      <div className={`chat-left-rail ${selectedUser ? 'hidden-mobile' : ''}`}>
        <button
          type="button"
          className={`rail-nav-btn ${sidebarTab === 'chats' ? 'active' : ''}`}
          onClick={() => setSidebarTab('chats')}
          title="Chats"
        >
          <div className="rail-icon-wrap">
            <MessageCircle size={20} />
            {totalUnread > 0 && (
              <span className="rail-badge">{totalUnread > 99 ? '99+' : totalUnread}</span>
            )}
          </div>
          <span className="rail-label">Chats</span>
        </button>

        <button
          type="button"
          className={`rail-nav-btn ${sidebarTab === 'calls' ? 'active' : ''}`}
          onClick={() => {
            setSidebarTab('calls');
            fetchCallLogs();
          }}
          title="Call Logs"
        >
          <Phone size={20} />
          <span className="rail-label">Calls</span>
        </button>
      </div>

      {/* Sidebar / Conversations or Call Logs Panel */}
      <div className={`conversations-panel ${selectedUser ? 'hidden-mobile' : ''}`}>
        <div className="conv-panel-header">
          {sidebarTab === 'chats' ? (
            <h3><MessageCircle size={18} /> Messages</h3>
          ) : (
            <>
              <h3><Phone size={18} /> Call Log</h3>
              {callLogs.length > 0 && (
                <button
                  type="button"
                  className="clear-calls-link"
                  onClick={() => setShowClearCallsConfirm(true)}
                  title="Clear all call logs"
                >
                  <Trash2 size={14} /> Clear
                </button>
              )}
            </>
          )}
        </div>

        <div className="search-bar conv-search">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder={sidebarTab === 'chats' ? 'Search chats...' : 'Search call logs...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="conv-list">
          {sidebarTab === 'chats' ? (
            loading ? (
              <div className="spinner-center"><div className="spinner-small"></div></div>
            ) : listError ? (
              <div style={{ padding: 12 }}>
                <ErrorBanner message={listError} onRetry={fetchConversations} />
              </div>
            ) : (
              <>
                {filteredConversations.length === 0 && newPeopleMatches.length === 0 ? (
                  <div className="empty-text">No conversations yet</div>
                ) : (
                  <>
                    {filteredConversations.map((conv) => {
                      const isConvOnline = conv.user?._id && onlineUsers.includes(conv.user._id);
                      const isConvTyping = conv.user?._id && typingUsers.includes(conv.user._id);
                      return (
                        <div
                          key={conv._id}
                          className={`conv-item ${selectedUser?._id === conv.user?._id ? 'active' : ''}`}
                          onClick={() => openConversation(conv.user)}
                        >
                          <div className="conv-avatar-wrap">
                            <div className="conv-avatar">
                              {conv.user?.profilePhoto && conv.user.profilePhoto !== 'no-photo.jpg' ? (
                                <img src={conv.user.profilePhoto} alt="" />
                              ) : (
                                conv.user?.name?.charAt(0).toUpperCase()
                              )}
                            </div>
                            {isConvOnline && <span className="online-dot" />}
                          </div>
                          <div className="conv-info">
                            <div className="conv-top-row">
                              <span className="conv-name">{conv.user?.name}</span>
                              {conv.lastMessage?.createdAt && (
                                <span className="conv-time">
                                  {new Date(conv.lastMessage.createdAt).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              )}
                            </div>
                            <div className="conv-bottom-row">
                              <span className={`conv-preview ${isConvTyping ? 'typing-preview' : ''}`}>
                                {isConvTyping
                                  ? 'Typing...'
                                  : formatPreviewLabel(conv.lastMessage, currentUser?._id)}
                              </span>
                              {conv.unreadCount > 0 && (
                                <span className="conv-unread-badge">{conv.unreadCount}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {newPeopleMatches.length > 0 && (
                      <>
                        <div className="conv-section-divider">Start New Chat</div>
                        {newPeopleMatches.map((person) => {
                          const isPersonOnline = person._id && onlineUsers.includes(person._id);
                          return (
                            <div
                              key={person._id}
                              className={`conv-item ${selectedUser?._id === person._id ? 'active' : ''}`}
                              onClick={() => openConversation(person)}
                            >
                              <div className="conv-avatar-wrap">
                                <div className="conv-avatar">
                                  {person.profilePhoto && person.profilePhoto !== 'no-photo.jpg' ? (
                                    <img src={person.profilePhoto} alt="" />
                                  ) : (
                                    person.name?.charAt(0).toUpperCase()
                                  )}
                                </div>
                                {isPersonOnline && <span className="online-dot" />}
                              </div>
                              <div className="conv-info">
                                <span className="conv-name">{person.name}</span>
                                <span className="conv-preview">
                                  {person.username ? `@${person.username}` : ''}
                                  {person.location?.city ? ` · ${person.location.city}` : ''}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}
                  </>
                )}
              </>
            )
          ) : loadingCalls ? (
            <div className="spinner-center"><div className="spinner-small"></div></div>
          ) : filteredCallLogs.length === 0 ? (
            <div className="empty-text">No call history yet</div>
          ) : (
            filteredCallLogs.map((call) => {
              const senderId = typeof call.sender === 'object' ? call.sender?._id : call.sender;
              const isSent = senderId === currentUser?._id;
              const otherUser = isSent ? call.receiver : call.sender;
              if (!otherUser) return null;

              const isOtherOnline = otherUser._id && onlineUsers.includes(otherUser._id);
              const isVideoCall = call.callData?.callType === 'video';
              const isMissedOrOffline = ['missed', 'offline', 'declined', 'busy'].includes(
                call.callData?.status
              );
              const callDate = new Date(call.createdAt);

              return (
                <div
                  key={call._id}
                  className={`conv-item call-log-item ${selectedUser?._id === otherUser._id ? 'active' : ''}`}
                  onClick={() => openConversation(otherUser)}
                >
                  <div className="conv-avatar-wrap">
                    <div className="conv-avatar">
                      {otherUser.profilePhoto && otherUser.profilePhoto !== 'no-photo.jpg' ? (
                        <img src={otherUser.profilePhoto} alt="" />
                      ) : (
                        otherUser.name?.charAt(0).toUpperCase()
                      )}
                    </div>
                    {isOtherOnline && <span className="online-dot" />}
                  </div>

                  <div className="conv-info">
                    <span className={`conv-name ${isMissedOrOffline && !isSent ? 'call-missed-name' : ''}`}>
                      {otherUser.name}
                    </span>
                    <span className="call-log-meta">
                      {isMissedOrOffline && !isSent ? (
                        <PhoneMissed size={13} className="call-dir-icon missed" />
                      ) : isSent ? (
                        <PhoneOutgoing size={13} className="call-dir-icon outgoing" />
                      ) : (
                        <PhoneIncoming size={13} className="call-dir-icon incoming" />
                      )}
                      <span>
                        {getCallSubtitle(call.callData, isSent)} ·{' '}
                        {callDate.toLocaleDateString([], { month: 'short', day: 'numeric' })}{' '}
                        {callDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </span>
                  </div>

                  <button
                    type="button"
                    className="call-log-callback-btn"
                    disabled={callState.status !== 'idle'}
                    onClick={(e) => {
                      e.stopPropagation();
                      startCall(otherUser, isVideoCall ? 'video' : 'audio');
                    }}
                    title={isVideoCall ? 'Video Call back' : 'Voice Call back'}
                  >
                    {isVideoCall ? <Video size={16} /> : <Phone size={16} />}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Draggable divider to resize sidebar width */}
      <div
        className="conv-resizer"
        onMouseDown={startResizingSidebar}
        onDoubleClick={resetSidebarWidth}
        title="Drag to resize sidebar (double-click to reset)"
      />

      {/* Chat Area / Chat Panel */}
      <div className={`chat-panel ${!selectedUser ? 'hidden-mobile' : ''}`}>
        {selectedUser ? (
          <>
            <div className="chat-header">
              <button className="back-btn" onClick={() => setSelectedUser(null)}>
                <ChevronLeft />
              </button>
              <div className="conv-avatar-wrap">
                <div className="chat-header-avatar">
                  {selectedUser.profilePhoto && selectedUser.profilePhoto !== 'no-photo.jpg' ? (
                    <img src={selectedUser.profilePhoto} alt="" />
                  ) : (
                    selectedUser.name?.charAt(0).toUpperCase()
                  )}
                </div>
                {isSelectedOnline && <span className="online-dot" />}
              </div>
              <div className="chat-header-meta">
                <h4>{selectedUser.name}</h4>
                <span className="chat-header-subtitle">
                  {selectedUser.username ? `@${selectedUser.username} · ` : ''}
                  {isSelectedTyping ? (
                    <span className="status-online">Typing...</span>
                  ) : isSelectedOnline ? (
                    <span className="status-online">Online</span>
                  ) : (
                    <span className="status-offline">{formatLastSeen(peerInfo.lastSeen)}</span>
                  )}
                </span>
              </div>

              <div className="chat-call-actions">
                <button
                  type="button"
                  className="chat-call-btn"
                  onClick={() => startCall(selectedUser, 'audio')}
                  disabled={!canCall}
                  title="Voice Call"
                >
                  <Phone size={18} />
                </button>
                <button
                  type="button"
                  className="chat-call-btn"
                  onClick={() => startCall(selectedUser, 'video')}
                  disabled={!canCall}
                  title="Video Call"
                >
                  <Video size={18} />
                </button>
                <div className="chat-menu-wrap" ref={headerMenuRef}>
                  <button
                    type="button"
                    className="chat-call-btn"
                    onClick={() => setShowHeaderMenu((prev) => !prev)}
                    title="More options"
                  >
                    <MoreVertical size={18} />
                  </button>

                  {showHeaderMenu && (
                    <div className="chat-header-dropdown">
                      <button
                        type="button"
                        className="chat-dropdown-item"
                        onClick={() => {
                          setShowHeaderMenu(false);
                          navigate(`/user/${selectedUser._id}`);
                        }}
                      >
                        <User size={15} />
                        <span>View profile</span>
                      </button>
                      <button
                        type="button"
                        className="chat-dropdown-item"
                        onClick={handleToggleBlock}
                      >
                        <ShieldBan size={15} />
                        <span>{peerInfo.isBlockedByMe ? 'Unblock user' : 'Block user'}</span>
                      </button>
                      <button
                        type="button"
                        className="chat-dropdown-item danger"
                        disabled={messages.length === 0}
                        onClick={() => {
                          setShowHeaderMenu(false);
                          setShowClearConfirm(true);
                        }}
                      >
                        <Trash2 size={15} />
                        <span>Clear chats</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="chat-messages">
              {loadingMessages ? (
                <div className="spinner-center"><div className="spinner-small"></div></div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const senderId = typeof msg.sender === 'object' ? msg.sender?._id : msg.sender;
                    const isSent = senderId === currentUser?._id;
                    const isCall = msg.mediaType === 'call';
                    const isVideoCall = msg.callData?.callType === 'video';
                    const isMissedOrOffline = ['missed', 'offline', 'declined', 'busy'].includes(
                      msg.callData?.status
                    );

                    const groupedReactions = groupReactions(msg.reactions, currentUser?._id);
                    const replySenderId =
                      typeof msg.replyTo?.sender === 'object'
                        ? msg.replyTo?.sender?._id
                        : msg.replyTo?.sender;
                    const replySenderLabel =
                      replySenderId === currentUser?._id ? 'You' : selectedUser.name;

                    return (
                      <div key={msg._id} className={`chat-bubble-container ${isSent ? 'sent' : 'received'}`}>
                        <div className="chat-bubble-wrapper">
                          <div className={`chat-bubble ${isCall && !msg.deletedForEveryone ? 'chat-bubble-call' : ''}`}>
                            <div className="msg-hover-actions">
                              {!msg.deletedForEveryone && !isCall && (
                                <>
                                  <button
                                    type="button"
                                    className="msg-action-btn"
                                    onClick={() => {
                                      setReplyingTo(msg);
                                      requestAnimationFrame(() => messageInputRef.current?.focus());
                                    }}
                                    title="Reply"
                                  >
                                    <Reply size={13} />
                                  </button>
                                  <div className="msg-react-wrap">
                                    <button
                                      type="button"
                                      className="msg-action-btn"
                                      onClick={() =>
                                        setActiveReactMsgId((prev) => (prev === msg._id ? null : msg._id))
                                      }
                                      title="React"
                                    >
                                      <SmilePlus size={13} />
                                    </button>
                                    {activeReactMsgId === msg._id && (
                                      <div className={`msg-react-bar ${isSent ? 'right' : 'left'}`}>
                                        {QUICK_REACTIONS.map((emoji) => (
                                          <button
                                            key={emoji}
                                            type="button"
                                            onClick={() => handleReactMessage(msg._id, emoji)}
                                          >
                                            {emoji}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </>
                              )}
                              <button
                                type="button"
                                className="msg-action-btn delete"
                                onClick={() => setDeleteTargetMsg({ msg, isSent })}
                                title="Delete message"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>

                            {msg.replyTo && !msg.deletedForEveryone && (
                              <div className="reply-quote-box">
                                <span className="reply-quote-author">{replySenderLabel}</span>
                                <span className="reply-quote-text">{formatReplySnippet(msg.replyTo)}</span>
                              </div>
                            )}

                            {msg.deletedForEveryone ? (
                              <p className="msg-deleted-text">
                                <Ban size={13} />
                                <span>{isSent ? 'You deleted this message' : 'This message was deleted'}</span>
                              </p>
                            ) : isCall ? (
                              <div className="chat-call-log">
                                <div className={`chat-call-icon ${isMissedOrOffline && !isSent ? 'missed' : ''}`}>
                                  {isVideoCall ? (
                                    <Video size={18} />
                                  ) : isMissedOrOffline && !isSent ? (
                                    <PhoneMissed size={18} />
                                  ) : isSent ? (
                                    <PhoneOutgoing size={18} />
                                  ) : (
                                    <PhoneIncoming size={18} />
                                  )}
                                </div>
                                <div className="chat-call-details">
                                  <span className="chat-call-title">
                                    {isVideoCall ? 'Video Call' : 'Voice Call'}
                                  </span>
                                  <span className="chat-call-subtitle">
                                    {getCallSubtitle(msg.callData, isSent)}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <>
                                {msg.mediaType === 'item' && (
                                  msg.sharedItem ? (
                                    <div
                                      className="chat-shared-post-card"
                                      onClick={() => navigate('/marketplace')}
                                      title="View in Marketplace"
                                    >
                                      <div className="shared-post-header">
                                        <ShoppingBag size={14} />
                                        <span className="shared-post-author">{msg.sharedItem.title}</span>
                                        <span className="shared-post-type">
                                          <IndianRupee size={10} style={{ display: 'inline' }} />
                                          {msg.sharedItem.price}
                                        </span>
                                      </div>
                                      {msg.sharedItem.images?.[0] && (
                                        <img
                                          src={msg.sharedItem.images[0]}
                                          alt={msg.sharedItem.title}
                                          className="shared-post-thumb"
                                        />
                                      )}
                                      <span className="shared-post-cta">
                                        {msg.sharedItem.category} · Tap to view in Market
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="chat-shared-post-card unavailable">
                                      <span>Listing is no longer available.</span>
                                    </div>
                                  )
                                )}
                                {msg.mediaType === 'location' && (
                                  <div className="chat-location-card">
                                    <div className="chat-loc-icon">
                                      <MapPin size={18} />
                                    </div>
                                    <div className="chat-loc-info">
                                      <strong>{msg.locationData?.label || 'Shared Location'}</strong>
                                      {msg.locationData?.lat != null && msg.locationData?.lng != null && (
                                        <span>
                                          {msg.locationData.lat}, {msg.locationData.lng}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                )}
                                {msg.mediaType === 'post' && (
                                  msg.sharedPost ? (
                                    <div
                                      className="chat-shared-post-card"
                                      onClick={() => setSharedPostPreview(msg.sharedPost)}
                                      title="View shared post"
                                    >
                                      <div className="shared-post-header">
                                        <div className="shared-post-avatar">
                                          {msg.sharedPost.author?.profilePhoto &&
                                          msg.sharedPost.author.profilePhoto !== 'no-photo.jpg' ? (
                                            <img src={msg.sharedPost.author.profilePhoto} alt="" />
                                          ) : (
                                            (msg.sharedPost.author?.name || 'U').charAt(0).toUpperCase()
                                          )}
                                        </div>
                                        <span className="shared-post-author">
                                          {msg.sharedPost.author?.username
                                            ? `@${msg.sharedPost.author.username}`
                                            : msg.sharedPost.author?.name || 'Neighbor'}
                                        </span>
                                        <span className="shared-post-type">{msg.sharedPost.type}</span>
                                      </div>
                                      {msg.sharedPost.images?.[0] && (
                                        <img
                                          src={msg.sharedPost.images[0]}
                                          alt="Shared post"
                                          className="shared-post-thumb"
                                        />
                                      )}
                                      <p className="shared-post-snippet">{msg.sharedPost.content}</p>
                                      <span className="shared-post-cta">Tap to view post</span>
                                    </div>
                                  ) : (
                                    <div className="chat-shared-post-card unavailable">
                                      <span>Shared post is no longer available.</span>
                                    </div>
                                  )
                                )}
                                {msg.mediaUrl && resolveMessageMediaType(msg) === 'image' && (
                                  <button
                                    type="button"
                                    className="chat-media-link-btn"
                                    onClick={() =>
                                      setLightboxMedia({ url: msg.mediaUrl, caption: msg.content || '' })
                                    }
                                    title="View image"
                                  >
                                    <img src={msg.mediaUrl} alt="Shared attachment" className="chat-media-img" />
                                  </button>
                                )}
                                {msg.mediaUrl && resolveMessageMediaType(msg) === 'audio' && (
                                  <ChatAudioPlayer src={msg.mediaUrl} />
                                )}
                                {msg.mediaUrl && resolveMessageMediaType(msg) === 'video' && (
                                  <video controls playsInline preload="metadata" src={msg.mediaUrl} className="chat-media-video" />
                                )}
                                {msg.content && <p>{msg.content}</p>}
                              </>
                            )}
                            <span className="bubble-time">
                              <span>
                                {new Date(msg.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              {isSent && !msg.deletedForEveryone && !isCall && (
                                msg.read ? (
                                  <CheckCheck size={15} strokeWidth={2.7} className="tick-read" title="Read" />
                                ) : msg.delivered ? (
                                  <CheckCheck size={14} className="tick-delivered" title="Delivered" />
                                ) : (
                                  <Check size={14} className="tick-sent" title="Sent" />
                                )
                              )}
                            </span>
                          </div>

                          {groupedReactions.length > 0 && (
                            <div className={`msg-reactions-row ${isSent ? 'sent' : 'received'}`}>
                              {groupedReactions.map((r) => (
                                <button
                                  key={r.emoji}
                                  type="button"
                                  className={`msg-reaction-pill ${r.reactedByMe ? 'mine' : ''}`}
                                  onClick={() => handleReactMessage(msg._id, r.emoji)}
                                >
                                  <span>{r.emoji}</span>
                                  {r.count > 1 && <span>{r.count}</span>}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={scrollRef} />
                </>
              )}
            </div>

            {chatError && (
              <div className="chat-error-banner">
                <span>{chatError}</span>
                <button type="button" onClick={() => setChatError('')}><X size={14} /></button>
              </div>
            )}

            {replyingTo && (
              <div className="chat-reply-preview">
                <div className="chat-reply-preview-body">
                  <span className="reply-preview-label">
                    Replying to{' '}
                    {(typeof replyingTo.sender === 'object'
                      ? replyingTo.sender?._id
                      : replyingTo.sender) === currentUser?._id
                      ? 'Yourself'
                      : selectedUser.name}
                  </span>
                  <span className="reply-preview-snippet">{formatReplySnippet(replyingTo)}</span>
                </div>
                <button
                  type="button"
                  className="preview-clear-btn"
                  onClick={() => setReplyingTo(null)}
                  title="Cancel reply"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {pendingMedia && (
              <div className="chat-media-preview">
                <div className="chat-media-preview-content">
                  {pendingMedia.type === 'image' && (
                    <img src={pendingMedia.previewUrl} alt="Preview" className="preview-thumb-img" />
                  )}
                  {pendingMedia.type === 'audio' && (
                    <audio controls src={pendingMedia.previewUrl} className="preview-thumb-audio" />
                  )}
                  {pendingMedia.type === 'video' && (
                    <video controls src={pendingMedia.previewUrl} className="preview-thumb-video" />
                  )}
                  <span className="preview-filename">{pendingMedia.file.name}</span>
                </div>
                <button
                  type="button"
                  className="preview-clear-btn"
                  onClick={clearPendingMedia}
                  title="Remove attachment"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {/* Hidden file pickers */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => handleFileSelect(e, 'image')}
            />
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => handleFileSelect(e, 'audio')}
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              hidden
              onChange={(e) => handleFileSelect(e, 'video')}
            />

            {isChatBlocked ? (
              <div className="chat-blocked-banner">
                {peerInfo.isBlockedByMe ? (
                  <>
                    <span>You blocked {selectedUser.name}. Unblock to send messages or call.</span>
                    <button type="button" className="unblock-inline-btn" onClick={handleToggleBlock}>
                      Unblock
                    </button>
                  </>
                ) : (
                  <span>You cannot send messages or call this user.</span>
                )}
              </div>
            ) : (
            <form className="chat-input-area" onSubmit={handleSendMessage}>
              {isRecording ? (
                <div className="chat-recording-bar">
                  <span className="recording-pulse" />
                  <span className="recording-label">
                    Recording voice... {formatRecordingTime(recordingSeconds)}
                  </span>
                  <button
                    type="button"
                    className="recording-cancel-btn"
                    onClick={() => stopVoiceRecording(true)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="recording-stop-btn"
                    onClick={() => stopVoiceRecording(false)}
                    title="Finish recording"
                  >
                    <Square size={16} /> Done
                  </button>
                </div>
              ) : (
                <>
                  <div className="chat-attach-wrap" ref={attachMenuRef}>
                    <button
                      type="button"
                      className={`chat-attach-trigger ${showAttachMenu ? 'open' : ''}`}
                      onClick={() => {
                        setShowEmojiPicker(false);
                        setShowAttachMenu((prev) => !prev);
                      }}
                      disabled={sending}
                      title="Attachments & Voice"
                    >
                      <Plus size={20} />
                    </button>

                    {showAttachMenu && (
                      <div className="chat-attach-menu">
                        <button
                          type="button"
                          className="chat-attach-menu-item"
                          onClick={() => {
                            setShowAttachMenu(false);
                            imageInputRef.current?.click();
                          }}
                        >
                          <span className="attach-badge image"><ImageIcon size={16} /></span>
                          <div className="attach-item-text">
                            <strong>Photo</strong>
                            <span>Send an image</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className="chat-attach-menu-item"
                          onClick={() => {
                            setShowAttachMenu(false);
                            audioInputRef.current?.click();
                          }}
                        >
                          <span className="attach-badge audio"><Music size={16} /></span>
                          <div className="attach-item-text">
                            <strong>Audio</strong>
                            <span>Send an audio file</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className="chat-attach-menu-item"
                          onClick={() => {
                            setShowAttachMenu(false);
                            videoInputRef.current?.click();
                          }}
                        >
                          <span className="attach-badge video"><Film size={16} /></span>
                          <div className="attach-item-text">
                            <strong>Video</strong>
                            <span>Send a video clip</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className="chat-attach-menu-item"
                          onClick={() => {
                            setShowAttachMenu(false);
                            startVoiceRecording();
                          }}
                        >
                          <span className="attach-badge mic"><Mic size={16} /></span>
                          <div className="attach-item-text">
                            <strong>Voice Mic</strong>
                            <span>Record voice message</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className="chat-attach-menu-item"
                          onClick={() => {
                            setShowAttachMenu(false);
                            handleShareLocation();
                          }}
                        >
                          <span className="attach-badge location"><MapPin size={16} /></span>
                          <div className="attach-item-text">
                            <strong>Location</strong>
                            <span>Share meetup spot</span>
                          </div>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="chat-emoji-wrap" ref={emojiPickerRef}>
                    <button
                      type="button"
                      className={`chat-emoji-trigger ${showEmojiPicker ? 'active' : ''}`}
                      onClick={() => {
                        setShowAttachMenu(false);
                        setShowEmojiPicker((prev) => !prev);
                      }}
                      disabled={sending}
                      title="Emojis"
                    >
                      <Smile size={20} />
                    </button>

                    {showEmojiPicker && (
                      <div className="chat-emoji-picker">
                        <div className="emoji-tabs">
                          {recentEmojis.length > 0 && (
                            <button
                              type="button"
                              className={`emoji-tab-btn ${activeEmojiTab === 'recent' ? 'active' : ''}`}
                              onClick={() => setActiveEmojiTab('recent')}
                              title="Recent"
                            >
                              🕒
                            </button>
                          )}
                          {EMOJI_CATEGORIES.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              className={`emoji-tab-btn ${activeEmojiTab === cat.id ? 'active' : ''}`}
                              onClick={() => setActiveEmojiTab(cat.id)}
                              title={cat.title}
                            >
                              {cat.label}
                            </button>
                          ))}
                        </div>

                        <div className="emoji-grid-title">
                          {activeEmojiTab === 'recent'
                            ? 'Recently Used'
                            : EMOJI_CATEGORIES.find((c) => c.id === activeEmojiTab)?.title}
                        </div>

                        <div className="emoji-grid">
                          {(activeEmojiTab === 'recent'
                            ? recentEmojis
                            : EMOJI_CATEGORIES.find((c) => c.id === activeEmojiTab)?.emojis || []
                          ).map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              className="emoji-cell"
                              onClick={() => handleInsertEmoji(emoji)}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="chat-input-pill">
                    <input
                      ref={messageInputRef}
                      type="text"
                      placeholder={pendingMedia ? 'Add a caption...' : 'Message...'}
                      value={newMessage}
                      onChange={(e) => handleTypingChange(e.target.value)}
                      disabled={sending}
                    />
                  </div>

                  <button
                    type="submit"
                    className="chat-send-btn"
                    disabled={(!newMessage.trim() && !pendingMedia) || sending}
                  >
                    {sending ? <Loader2 size={18} className="spin" /> : <Send size={20} />}
                  </button>
                </>
              )}
            </form>
            )}
          </>
        ) : (
          <div className="chat-empty">
            <div className="chat-empty-icon">
              <MessageCircle size={48} strokeWidth={1} />
            </div>
            <h3>Your Messages</h3>
            <p>Send photos, audio, videos, or start a voice/video call with a neighbor.</p>
            <button className="btn btn-primary btn-small" onClick={() => navigate('/people')}>
              New Message
            </button>
          </div>
        )}
      </div>

      {/* Delete Single Message Modal (WhatsApp style) */}
      {deleteTargetMsg && (
        <div className="chat-confirm-overlay" onClick={() => !deleting && setDeleteTargetMsg(null)}>
          <div className="chat-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <h4>Delete message?</h4>
            <p>Choose how you want to delete this message.</p>
            <div className="chat-confirm-actions">
              {deleteTargetMsg.isSent && !deleteTargetMsg.msg.deletedForEveryone && (
                <button
                  type="button"
                  className="chat-confirm-btn danger"
                  disabled={deleting}
                  onClick={() => handleDeleteSingleMessage('everyone')}
                >
                  Delete for everyone
                </button>
              )}
              <button
                type="button"
                className="chat-confirm-btn danger-outline"
                disabled={deleting}
                onClick={() => handleDeleteSingleMessage('me')}
              >
                Delete for me
              </button>
              <button
                type="button"
                className="chat-confirm-btn cancel"
                disabled={deleting}
                onClick={() => setDeleteTargetMsg(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Chat History Modal */}
      {showClearConfirm && selectedUser && (
        <div className="chat-confirm-overlay" onClick={() => !deleting && setShowClearConfirm(false)}>
          <div className="chat-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <h4>Clear chat history?</h4>
            <p>
              All messages, media, and call history with <strong>{selectedUser.name}</strong> will be deleted for you.
            </p>
            <div className="chat-confirm-actions">
              <button
                type="button"
                className="chat-confirm-btn danger"
                disabled={deleting}
                onClick={handleClearChat}
              >
                {deleting ? 'Clearing...' : 'Clear chats'}
              </button>
              <button
                type="button"
                className="chat-confirm-btn cancel"
                disabled={deleting}
                onClick={() => setShowClearConfirm(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {/* In-App Image Lightbox Modal */}
      {lightboxMedia && (
        <div className="chat-lightbox-overlay" onClick={() => setLightboxMedia(null)}>
          <div className="chat-lightbox-topbar" onClick={(e) => e.stopPropagation()}>
            <a
              href={lightboxMedia.url}
              download
              className="chat-lightbox-action"
              title="Download image"
            >
              <Download size={18} />
            </a>
            <button
              type="button"
              className="chat-lightbox-action"
              onClick={() => setLightboxMedia(null)}
              title="Close"
            >
              <X size={20} />
            </button>
          </div>
          <div className="chat-lightbox-content" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxMedia.url} alt="Full preview" className="chat-lightbox-img" />
            {lightboxMedia.caption && (
              <p className="chat-lightbox-caption">{lightboxMedia.caption}</p>
            )}
          </div>
        </div>
      )}

      {/* In-App Shared Post Preview Modal */}
      {sharedPostPreview && (
        <div className="chat-confirm-overlay" onClick={() => setSharedPostPreview(null)}>
          <div className="shared-post-modal" onClick={(e) => e.stopPropagation()}>
            <div className="share-modal-header">
              <div className="shared-post-modal-author">
                <div className="shared-post-avatar">
                  {sharedPostPreview.author?.profilePhoto &&
                  sharedPostPreview.author.profilePhoto !== 'no-photo.jpg' ? (
                    <img src={sharedPostPreview.author.profilePhoto} alt="" />
                  ) : (
                    (sharedPostPreview.author?.name || 'U').charAt(0).toUpperCase()
                  )}
                </div>
                <div>
                  <strong>{sharedPostPreview.author?.name || 'Neighbor'}</strong>
                  {sharedPostPreview.author?.username && (
                    <span>@{sharedPostPreview.author.username}</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="share-modal-close"
                onClick={() => setSharedPostPreview(null)}
              >
                <X size={18} />
              </button>
            </div>

            {sharedPostPreview.images?.[0] && (
              <img
                src={sharedPostPreview.images[0]}
                alt="Shared post"
                className="shared-post-modal-img"
              />
            )}

            <p className="shared-post-modal-text">{sharedPostPreview.content}</p>

            <div className="shared-post-modal-footer">
              <span className="shared-post-type">{sharedPostPreview.type}</span>
              {sharedPostPreview.author?._id && (
                <button
                  type="button"
                  className="share-send-btn"
                  onClick={() => {
                    const authorId = sharedPostPreview.author._id;
                    setSharedPostPreview(null);
                    navigate(`/user/${authorId}`);
                  }}
                >
                  View Author Profile
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clear Call History Modal */}
      {showClearCallsConfirm && (
        <div className="chat-confirm-overlay" onClick={() => !deleting && setShowClearCallsConfirm(false)}>
          <div className="chat-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <h4>Clear call log?</h4>
            <p>All voice and video call history entries will be removed for you.</p>
            <div className="chat-confirm-actions">
              <button
                type="button"
                className="chat-confirm-btn danger"
                disabled={deleting}
                onClick={handleClearCallLogs}
              >
                {deleting ? 'Clearing...' : 'Clear call log'}
              </button>
              <button
                type="button"
                className="chat-confirm-btn cancel"
                disabled={deleting}
                onClick={() => setShowClearCallsConfirm(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Messages;
