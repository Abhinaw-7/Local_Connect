import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Search, Send, Loader2, IndianRupee } from 'lucide-react';
import API from '../api';

const SharePostModal = ({ post = null, item = null, onClose }) => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sendingTo, setSendingTo] = useState(null);
  const [error, setError] = useState('');

  const isItem = Boolean(item);
  const targetObj = item || post;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const [convRes, usersRes] = await Promise.all([
          search.trim() ? Promise.resolve({ data: [] }) : API.get('/messages/conversations/all'),
          API.get('/auth/users', {
            params: search.trim() ? { search: search.trim() } : {},
          }),
        ]);

        const merged = [];
        const seen = new Set();

        (convRes.data || []).forEach((c) => {
          if (c.user?._id && !seen.has(c.user._id)) {
            seen.add(c.user._id);
            merged.push({ ...c.user, isRecent: true });
          }
        });

        (usersRes.data || []).forEach((u) => {
          if (u._id && !seen.has(u._id)) {
            seen.add(u._id);
            merged.push({ ...u, isRecent: false });
          }
        });

        setUsers(merged);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [search]);

  const handleShareToUser = async (target) => {
    if (!target?._id || sendingTo || !targetObj?._id) return;
    setSendingTo(target._id);
    setError('');
    try {
      await API.post('/messages', {
        receiverId: target._id,
        content: note.trim(),
        mediaType: isItem ? 'item' : 'post',
        sharedPost: isItem ? null : targetObj._id,
        sharedItem: isItem ? targetObj._id : null,
      });
      onClose();
      navigate(
        `/messages?user=${target._id}&name=${encodeURIComponent(target.name || '')}&username=${encodeURIComponent(target.username || '')}`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not share to this chat.');
      setSendingTo(null);
    }
  };

  if (!targetObj) return null;

  return (
    <div className="chat-confirm-overlay" onClick={onClose}>
      <div className="share-post-modal" onClick={(e) => e.stopPropagation()}>
        <div className="share-modal-header">
          <h4>{isItem ? 'Share Listing to Chat' : 'Share Post to Chat'}</h4>
          <button type="button" className="share-modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="share-post-preview">
          {targetObj.images?.[0] && (
            <img src={targetObj.images[0]} alt="" className="share-preview-thumb" />
          )}
          <div className="share-preview-meta">
            {isItem ? (
              <>
                <span className="share-preview-author">
                  {targetObj.title} · <IndianRupee size={11} style={{ display: 'inline' }} />
                  {targetObj.price}
                </span>
                <p className="share-preview-text">{targetObj.description}</p>
              </>
            ) : (
              <>
                <span className="share-preview-author">
                  {targetObj.author?.username
                    ? `@${targetObj.author.username}`
                    : targetObj.author?.name || 'Post'}
                </span>
                <p className="share-preview-text">{targetObj.content}</p>
              </>
            )}
          </div>
        </div>

        <input
          type="text"
          className="share-note-input"
          placeholder="Add an optional note..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
        />

        <div className="share-search-box">
          <Search size={15} />
          <input
            type="text"
            placeholder="Search anyone by name, @handle, city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {error && <div className="alert alert-error" style={{ marginBottom: 8 }}>{error}</div>}

        <div className="share-user-list">
          {loading ? (
            <div className="spinner-center"><div className="spinner-small" /></div>
          ) : users.length === 0 ? (
            <p className="empty-text" style={{ padding: '20px 0' }}>No matching users found.</p>
          ) : (
            users.map((u) => (
              <div
                key={u._id}
                className="share-user-row"
                onClick={() => handleShareToUser(u)}
              >
                <div className="share-user-avatar">
                  {u.profilePhoto && u.profilePhoto !== 'no-photo.jpg' ? (
                    <img src={u.profilePhoto} alt={u.name} />
                  ) : (
                    u.name?.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="share-user-info">
                  <strong>{u.name}</strong>
                  <span>
                    {u.username ? `@${u.username}` : ''}
                    {u.location?.city ? ` · ${u.location.city}` : ''}
                    {u.isRecent ? ' · Recent' : ''}
                  </span>
                </div>
                <button
                  type="button"
                  className="share-send-btn"
                  disabled={Boolean(sendingTo)}
                >
                  {sendingTo === u._id ? (
                    <Loader2 size={14} className="spin" />
                  ) : (
                    <>
                      <Send size={13} /> Send
                    </>
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default SharePostModal;
