import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  MapPin,
  Save,
  LogOut,
  Grid3X3,
  LayoutList,
  Heart,
  MessageCircle,
  Sparkles,
  AtSign,
  Shield,
  FileText,
  X,
  Clock,
  ChevronLeft,
  ChevronRight,
  Send,
  Copy,
  Check,
  Edit3,
  Flame,
  Zap,
  Palette,
  Share2,
  Bookmark,
  IndianRupee,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import API from '../api';
import ImageUpload from '../components/ImageUpload';
import SharePostModal from '../components/SharePostModal';
import ErrorBanner from '../components/ErrorBanner';

const typeColors = {
  help: '#ff4d6d',
  announcement: '#ffb703',
  event: '#a855f7',
  question: '#38bdf8',
  general: '#84cc16',
};

const VIBE_OPTIONS = [
  { id: 'main', emoji: '✨', label: 'Main Character' },
  { id: 'lofi', emoji: '🎧', label: 'Lo-fi Chill' },
  { id: 'outside', emoji: '🔥', label: 'Outside' },
  { id: 'coffee', emoji: '☕', label: 'Coffee Run' },
  { id: 'building', emoji: '🛠️', label: 'Building' },
  { id: 'afk', emoji: '🌙', label: 'Lowkey AFK' },
];

const timeAgo = (date) => {
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'just now';
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
};

/* ─── Post Modal ─── */
const PostModal = ({ post, user, onClose, onPrev, onNext, hasPrev, hasNext }) => {
  const [likes, setLikes] = useState(post?.likes || []);
  const [comments, setComments] = useState(post?.comments || []);
  const [commentText, setCommentText] = useState('');
  const [liking, setLiking] = useState(false);
  const [commenting, setCommenting] = useState(false);
  const [sharing, setSharing] = useState(false);

  const isLiked = likes.includes(user?._id);

  useEffect(() => {
    setLikes(post?.likes || []);
    setComments(post?.comments || []);
    setCommentText('');
  }, [post?._id]);

  const handleBackdrop = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleLike = async () => {
    if (liking || !user) return;
    setLiking(true);
    setLikes((prev) =>
      prev.includes(user._id) ? prev.filter((id) => id !== user._id) : [...prev, user._id]
    );
    try {
      const { data } = await API.put(`/posts/${post._id}/like`);
      setLikes(data);
    } catch (err) {
      console.error(err);
      setLikes(post.likes || []);
    } finally {
      setLiking(false);
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || commenting || !user) return;
    setCommenting(true);
    try {
      const { data } = await API.post(`/posts/${post._id}/comments`, { text: commentText });
      setComments(data);
      setCommentText('');
    } catch (err) {
      console.error(err);
    } finally {
      setCommenting(false);
    }
  };

  if (!post) return null;

  return (
    <div className="ig-modal-backdrop" onClick={handleBackdrop}>
      {hasPrev && (
        <button className="ig-modal-arrow ig-modal-arrow--left" onClick={onPrev}>
          <ChevronLeft size={28} />
        </button>
      )}
      {hasNext && (
        <button className="ig-modal-arrow ig-modal-arrow--right" onClick={onNext}>
          <ChevronRight size={28} />
        </button>
      )}

      <div className="ig-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-left">
          {post.images && post.images.length > 0 ? (
            <img src={post.images[0]} alt="Post" className="ig-modal-main-img" />
          ) : (
            <div className="ig-modal-no-image">
              <span
                className="ig-modal-type-badge"
                style={{ background: typeColors[post.type] || typeColors.general }}
              >
                {post.type}
              </span>
              <p className="ig-modal-content-preview">{post.content}</p>
            </div>
          )}
        </div>

        <div className="ig-modal-right">
          <div className="ig-modal-header">
            <div className="ig-modal-author">
              <div className="ig-modal-avatar">
                {user?.profilePhoto && user.profilePhoto !== 'no-photo.jpg' ? (
                  <img src={user.profilePhoto} alt="" className="ig-avatar-img" />
                ) : (
                  user?.name?.charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <span className="ig-modal-author-name">
                  {user?.username ? `@${user.username}` : user?.name}
                </span>
                {post.location?.city && (
                  <span className="ig-modal-location">
                    <MapPin size={11} /> {post.location.city}
                  </span>
                )}
              </div>
            </div>
            <button className="ig-modal-close" onClick={onClose}>
              <X size={20} />
            </button>
          </div>

          <div className="ig-modal-meta">
            <span
              className="ig-modal-type-pill"
              style={{ background: typeColors[post.type] || typeColors.general }}
            >
              {post.type}
            </span>
            <span className="ig-modal-time">
              <Clock size={12} /> {timeAgo(post.createdAt)}
            </span>
          </div>

          <div className="ig-modal-body">
            <p className="ig-modal-text">{post.content}</p>
            {post.images && post.images.length > 1 && (
              <div className="ig-modal-extra-images">
                {post.images.slice(1).map((img, i) => (
                  <img key={i} src={img} alt="Post" className="ig-modal-extra-img" />
                ))}
              </div>
            )}
            {comments.length > 0 && (
              <div className="ig-modal-comments-inline">
                <div className="ig-modal-comments-divider" />
                {comments.map((c, i) => (
                  <div key={i} className="ig-modal-comment">
                    <div className="ig-modal-comment-avatar">
                      {c.user?.profilePhoto && c.user.profilePhoto !== 'no-photo.jpg' ? (
                        <img src={c.user.profilePhoto} alt="" className="ig-avatar-img" />
                      ) : (
                        (c.user?.name || 'U').charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="ig-modal-comment-body">
                      <span className="ig-modal-comment-author">
                        {c.user?.username ? `@${c.user.username}` : c.user?.name || 'User'}
                      </span>
                      <span className="ig-modal-comment-text">{c.text}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ig-modal-stats">
            <button
              className={`ig-modal-like-btn ${isLiked ? 'liked' : ''}`}
              onClick={handleLike}
              disabled={liking}
            >
              <Heart
                size={22}
                fill={isLiked ? 'var(--accent)' : 'none'}
                color={isLiked ? 'var(--accent)' : 'currentColor'}
              />
            </button>
            <span className="ig-modal-stat">
              <strong>{likes.length}</strong> {likes.length === 1 ? 'like' : 'likes'}
            </span>
            <span className="ig-modal-stat" style={{ marginLeft: 'auto' }}>
              <MessageCircle size={16} color="var(--primary-light)" />
              <strong>{comments.length}</strong>
            </span>
            <button
              type="button"
              className="gz-modal-share-btn"
              onClick={() => setSharing(true)}
              title="Share to Chat"
            >
              <Share2 size={15} /> Share
            </button>
          </div>

          {sharing && (
            <SharePostModal
              post={{ ...post, author: post.author || user }}
              onClose={() => setSharing(false)}
            />
          )}

          <form className="ig-modal-comment-form" onSubmit={handleComment}>
            <input
              type="text"
              className="ig-modal-comment-input"
              placeholder="Drop a comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              maxLength={300}
            />
            <button
              type="submit"
              className="ig-modal-comment-send"
              disabled={!commentText.trim() || commenting}
            >
              {commenting ? <span className="spinner-small" /> : <Send size={16} />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

const Profile = () => {
  const { user, logout, updateProfile } = useAuth();
  const { auraTheme, cycleAura } = useTheme();
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    username: user?.username || '',
    bio: user?.bio || '',
    profilePhoto: user?.profilePhoto || '',
    location: {
      city: user?.location?.city || '',
      area: user?.location?.area || '',
      pincode: user?.location?.pincode || '',
    },
  });
  const [posts, setPosts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [savedItems, setSavedItems] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [postsError, setPostsError] = useState('');
  const [savedError, setSavedError] = useState('');
  const [profileTab, setProfileTab] = useState('drops'); // 'drops' | 'saved'
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedToast, setSavedToast] = useState(false);
  const [copiedHandle, setCopiedHandle] = useState(false);
  const [modalIndex, setModalIndex] = useState(null);
  const [postFilter, setPostFilter] = useState('all');
  const [viewMode, setViewMode] = useState('bento'); // 'bento' | 'feed'
  const [showVibePicker, setShowVibePicker] = useState(false);

  const [selectedVibe, setSelectedVibe] = useState(() => {
    const saved = localStorage.getItem('localconnect_profile_vibe');
    return VIBE_OPTIONS.find((v) => v.id === saved) || VIBE_OPTIONS[0];
  });

  const fetchUserPosts = async () => {
    if (!user?._id) return;
    setLoadingPosts(true);
    setPostsError('');
    try {
      const { data } = await API.get(`/posts/user/${user._id}`);
      setPosts(data);
    } catch (err) {
      console.error(err);
      setPostsError(err.friendlyMessage || 'Could not load your posts. Please try again.');
    } finally {
      setLoadingPosts(false);
    }
  };

  useEffect(() => {
    const fetchFreshProfile = async () => {
      try {
        const { data } = await API.get('/auth/me');
        updateProfile(data);
        setFormData({
          name: data?.name || '',
          username: data?.username || '',
          bio: data?.bio || '',
          profilePhoto: data?.profilePhoto || '',
          location: {
            city: data?.location?.city || '',
            area: data?.location?.area || '',
            pincode: data?.location?.pincode || '',
          },
        });
      } catch (err) {
        console.error(err);
      }
    };

    if (user?._id) {
      fetchFreshProfile();
      fetchUserPosts();
    }
  }, [user?._id]);

  const fetchSavedData = async () => {
    setLoadingSaved(true);
    setSavedError('');
    try {
      const [postsRes, itemsRes] = await Promise.all([
        API.get('/posts/saved'),
        API.get('/marketplace/saved'),
      ]);
      setSavedPosts(postsRes.data || []);
      setSavedItems(itemsRes.data || []);
    } catch (err) {
      console.error(err);
      setSavedError(err.friendlyMessage || 'Could not load saved items. Please try again.');
    } finally {
      setLoadingSaved(false);
    }
  };

  useEffect(() => {
    if (profileTab === 'saved' && user?._id) {
      fetchSavedData();
    }
  }, [profileTab, user?._id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (['city', 'area', 'pincode'].includes(name)) {
      setFormData({ ...formData, location: { ...formData.location, [name]: value } });
    } else if (name === 'username') {
      setFormData({ ...formData, [name]: value.toLowerCase().replace(/[^a-z0-9._]/g, '') });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await API.put('/auth/profile', formData);
      updateProfile(data);
      setEditing(false);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } catch (err) {
      setError(err.friendlyMessage || err.response?.data?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyHandle = async () => {
    if (!user?.username) return;
    try {
      await navigator.clipboard.writeText(`@${user.username}`);
      setCopiedHandle(true);
      setTimeout(() => setCopiedHandle(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSelectVibe = (vibe) => {
    setSelectedVibe(vibe);
    setShowVibePicker(false);
    try {
      localStorage.setItem('localconnect_profile_vibe', vibe.id);
    } catch {
      // ignore
    }
  };

  const handleCycleAura = () => {
    cycleAura();
  };

  const totalLikes = posts.reduce((s, p) => s + (p.likes?.length || 0), 0);
  const totalComments = posts.reduce((s, p) => s + (p.comments?.length || 0), 0);

  const displayedPosts = profileTab === 'saved' ? savedPosts : posts;
  const filteredPosts = displayedPosts.filter((p) => {
    if (postFilter === 'all') return true;
    if (postFilter === 'photos') return p.images && p.images.length > 0;
    return p.type === postFilter;
  });

  const openPostModal = (post) => {
    const sourceList = profileTab === 'saved' ? savedPosts : posts;
    const realIdx = sourceList.findIndex((p) => p._id === post._id);
    if (realIdx !== -1) setModalIndex(realIdx);
  };

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString([], { month: 'short', year: 'numeric' })
    : '2026';

  return (
    <div className="gz-profile-page">
      {modalIndex !== null && (
        <PostModal
          post={displayedPosts[modalIndex]}
          user={displayedPosts[modalIndex]?.author?.name ? displayedPosts[modalIndex].author : user}
          onClose={() => setModalIndex(null)}
          onPrev={() => setModalIndex((i) => Math.max(0, i - 1))}
          onNext={() => setModalIndex((i) => Math.min(displayedPosts.length - 1, i + 1))}
          hasPrev={modalIndex > 0}
          hasNext={modalIndex < displayedPosts.length - 1}
        />
      )}

      {savedToast && (
        <div className="gz-toast">
          <Sparkles size={15} /> Profile vibe updated!
        </div>
      )}

      {/* ── HERO BENTO BANNER ── */}
      <section className="gz-hero-card">
        <div className="gz-banner-mesh">
          <div className="gz-banner-grid-overlay" />
          <div className="gz-banner-top-pills">
            <span className="gz-sticker-pill">
              <Zap size={12} /> {auraTheme.name}
            </span>
            <button
              type="button"
              className="gz-aura-switch-btn"
              onClick={handleCycleAura}
              title="Switch profile aura color"
            >
              <Palette size={14} /> Switch Aura
            </button>
          </div>
        </div>

        <div className="gz-hero-body">
          <div className="gz-avatar-cluster">
            <div className="gz-avatar-frame">
              {user?.profilePhoto && user.profilePhoto !== 'no-photo.jpg' ? (
                <img src={user.profilePhoto} alt={user?.name} />
              ) : (
                <span>{user?.name?.charAt(0)?.toUpperCase() || '?'}</span>
              )}
            </div>
            <span className="gz-live-badge" title="Current Vibe">
              {selectedVibe.emoji}
            </span>
          </div>

          <div className="gz-identity-col">
            <div className="gz-name-row">
              <h1>{user?.name}</h1>
              <span className={`gz-role-chip ${user?.role === 'admin' ? 'admin' : ''}`}>
                <Shield size={11} /> {user?.role || 'neighbor'}
              </span>
            </div>

            <div className="gz-handle-row">
              {user?.username ? (
                <button
                  type="button"
                  className="gz-handle-btn"
                  onClick={handleCopyHandle}
                  title="Copy handle"
                >
                  <span>@{user.username}</span>
                  {copiedHandle ? <Check size={13} /> : <Copy size={12} />}
                </button>
              ) : (
                <button
                  type="button"
                  className="gz-handle-btn missing"
                  onClick={() => setEditing(true)}
                >
                  + claim your @handle
                </button>
              )}

              {user?.location?.city && (
                <span className="gz-location-chip">
                  <MapPin size={12} />
                  {user.location.area ? `${user.location.area}, ` : ''}
                  {user.location.city}
                </span>
              )}
            </div>
          </div>

          <div className="gz-hero-actions">
            {user?.role === 'admin' && (
              <Link to="/admin" className="gz-btn-pill ghost" title="Admin Moderation">
                <Shield size={15} /> Admin
              </Link>
            )}
            <button
              type="button"
              className={`gz-btn-pill ${editing ? 'danger' : 'primary'}`}
              onClick={() => setEditing((prev) => !prev)}
            >
              {editing ? (
                <>
                  <X size={15} /> Close
                </>
              ) : (
                <>
                  <Edit3 size={15} /> Edit Vibe
                </>
              )}
            </button>
            <button
              type="button"
              className="gz-btn-pill ghost"
              onClick={logout}
              title="Logout"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* ── BENTO GRID: BIO + STATS + MOOD ── */}
      <section className="gz-bento-grid">
        <div className="gz-bento-card gz-bio-card">
          <div className="gz-bento-kicker">
            <Sparkles size={13} /> ABOUT ME
          </div>
          <p className={`gz-bio-copy ${!user?.bio ? 'empty' : ''}`}>
            {user?.bio || 'No bio yet — hit Edit Vibe and tell your block what you’re about.'}
          </p>
          <div className="gz-bio-footer">
            <span>Joined {memberSince}</span>
            {user?.location?.pincode && <span>PIN {user.location.pincode}</span>}
          </div>
        </div>

        <div className="gz-bento-card gz-stat-card">
          <span className="gz-stat-num">{posts.length}</span>
          <span className="gz-stat-tag">
            <Grid3X3 size={13} /> Drops
          </span>
        </div>

        <div className="gz-bento-card gz-stat-card hype">
          <span className="gz-stat-num">{totalLikes}</span>
          <span className="gz-stat-tag">
            <Flame size={13} /> Hype
          </span>
        </div>

        <div className="gz-bento-card gz-stat-card">
          <span className="gz-stat-num">{totalComments}</span>
          <span className="gz-stat-tag">
            <MessageCircle size={13} /> Yaps
          </span>
        </div>

        <div className="gz-bento-card gz-vibe-card">
          <div className="gz-vibe-header">
            <span className="gz-bento-kicker">CURRENT VIBE</span>
            <button
              type="button"
              className="gz-vibe-change-btn"
              onClick={() => setShowVibePicker((prev) => !prev)}
            >
              {showVibePicker ? 'Done' : 'Change'}
            </button>
          </div>

          {showVibePicker ? (
            <div className="gz-vibe-options">
              {VIBE_OPTIONS.map((vibe) => (
                <button
                  key={vibe.id}
                  type="button"
                  className={`gz-vibe-opt ${selectedVibe.id === vibe.id ? 'active' : ''}`}
                  onClick={() => handleSelectVibe(vibe)}
                >
                  <span>{vibe.emoji}</span>
                  <span>{vibe.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="gz-vibe-current" onClick={() => setShowVibePicker(true)}>
              <span className="gz-vibe-emoji">{selectedVibe.emoji}</span>
              <div>
                <strong>{selectedVibe.label}</strong>
                <small>Tap to switch mood</small>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── EDIT PROFILE PANEL ── */}
      {editing && (
        <form className="gz-edit-panel" onSubmit={handleUpdate}>
          <div className="gz-edit-header">
            <h3>Customize Your Profile</h3>
            <span>Make it yours</span>
          </div>
          {error && <div className="alert alert-error">{error}</div>}

          <div className="gz-edit-grid">
            <div className="input-group">
              <User className="input-icon" size={16} />
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Display Name"
                required
              />
            </div>

            <div className="input-group">
              <AtSign className="input-icon" size={16} />
              <input
                type="text"
                name="username"
                value={formData.username}
                onChange={handleChange}
                placeholder="username"
                required
              />
            </div>

            <div className="input-group gz-span-full">
              <FileText className="input-icon" size={16} />
              <textarea
                name="bio"
                value={formData.bio}
                onChange={handleChange}
                placeholder="Drop your bio, hobbies, or neighborhood energy..."
                rows={2}
              />
            </div>

            <div className="input-group">
              <MapPin className="input-icon" size={16} />
              <input
                type="text"
                name="city"
                value={formData.location.city}
                onChange={handleChange}
                placeholder="City"
                required
              />
            </div>

            <div className="input-group">
              <input
                type="text"
                name="area"
                value={formData.location.area}
                onChange={handleChange}
                placeholder="Area / Neighborhood"
                style={{ paddingLeft: '16px' }}
              />
            </div>

            <div className="input-group">
              <input
                type="text"
                name="pincode"
                value={formData.location.pincode}
                onChange={handleChange}
                placeholder="Pincode"
                required
                style={{ paddingLeft: '16px' }}
              />
            </div>

            <div className="gz-upload-slot">
              <ImageUpload
                label="Update Avatar"
                onUpload={(url) => setFormData({ ...formData, profilePhoto: url })}
                preview={formData.profilePhoto}
              />
            </div>
          </div>

          <button type="submit" className="gz-save-btn" disabled={saving}>
            {saving ? (
              <span className="spinner-small" />
            ) : (
              <>
                <Save size={16} /> Save Profile
              </>
            )}
          </button>
        </form>
      )}

      {/* ── PRIMARY PROFILE TABS (MY DROPS vs SAVED) ── */}
      <div className="gz-profile-section-tabs">
        <button
          type="button"
          className={`gz-section-tab ${profileTab === 'drops' ? 'active' : ''}`}
          onClick={() => {
            setProfileTab('drops');
            setModalIndex(null);
          }}
        >
          <Grid3X3 size={15} /> My Drops ({posts.length})
        </button>
        <button
          type="button"
          className={`gz-section-tab ${profileTab === 'saved' ? 'active' : ''}`}
          onClick={() => {
            setProfileTab('saved');
            setModalIndex(null);
          }}
        >
          <Bookmark size={15} /> Saved
        </button>
      </div>

      {/* ── POSTS TOOLBAR (FILTERS + VIEW SWITCH) ── */}
      <div className="gz-feed-toolbar">
        <div className="gz-filter-pills">
          {[
            { id: 'all', label: 'All Drops' },
            { id: 'photos', label: 'Photos' },
            { id: 'general', label: 'General' },
            { id: 'event', label: 'Events' },
            { id: 'help', label: 'Help' },
            { id: 'question', label: 'Questions' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`gz-filter-chip ${postFilter === tab.id ? 'active' : ''}`}
              onClick={() => setPostFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="gz-view-switch">
          <button
            type="button"
            className={viewMode === 'bento' ? 'active' : ''}
            onClick={() => setViewMode('bento')}
            title="Grid view"
          >
            <Grid3X3 size={16} />
          </button>
          <button
            type="button"
            className={viewMode === 'feed' ? 'active' : ''}
            onClick={() => setViewMode('feed')}
            title="List view"
          >
            <LayoutList size={16} />
          </button>
        </div>
      </div>

      {/* ── POSTS DISPLAY ── */}
      <div className="gz-posts-wrap">
        {(profileTab === 'saved' ? loadingSaved : loadingPosts) ? (
          <div className="page-loader">
            <div className="spinner" />
          </div>
        ) : (profileTab === 'saved' ? savedError : postsError) ? (
          <ErrorBanner
            message={profileTab === 'saved' ? savedError : postsError}
            onRetry={profileTab === 'saved' ? fetchSavedData : fetchUserPosts}
          />
        ) : filteredPosts.length === 0 && (profileTab !== 'saved' || savedItems.length === 0) ? (
          <div className="gz-empty-drops">
            <Sparkles size={40} strokeWidth={1.3} />
            <h3>
              {profileTab === 'saved'
                ? 'Nothing saved yet'
                : posts.length === 0
                ? 'Nothing dropped yet'
                : 'No drops in this filter'}
            </h3>
            <p>
              {profileTab === 'saved'
                ? 'Tap the bookmark icon on any post or marketplace listing to save it here.'
                : posts.length === 0
                ? 'Share a moment, local tip, or photo from your neighborhood.'
                : 'Try switching back to All Drops to see everything.'}
            </p>
          </div>
        ) : viewMode === 'bento' ? (
          <div className="gz-posts-bento">
            {filteredPosts.map((post, idx) => {
              const hasImage = post.images && post.images.length > 0;
              const isFeatured = idx === 0 && filteredPosts.length >= 3;
              return (
                <div
                  key={post._id}
                  className={`gz-post-card ${isFeatured ? 'featured' : ''}`}
                  onClick={() => openPostModal(post)}
                >
                  {hasImage && (
                    <img src={post.images[0]} alt="" className="gz-post-img" />
                  )}
                  <div className={`gz-post-scrim ${hasImage ? 'with-img' : 'text-only'}`} />
                  <div className="gz-post-top">
                    <span
                      className="gz-post-tag"
                      style={{ background: typeColors[post.type] || typeColors.general }}
                    >
                      {post.type}
                    </span>
                    <span className="gz-post-time">{timeAgo(post.createdAt)}</span>
                  </div>
                  <div className="gz-post-bottom">
                    <p className="gz-post-caption">{post.content}</p>
                    <div className="gz-post-metrics">
                      <span>
                        <Heart size={14} /> {post.likes?.length || 0}
                      </span>
                      <span>
                        <MessageCircle size={14} /> {post.comments?.length || 0}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="gz-posts-list">
            {filteredPosts.map((post) => (
              <div
                key={post._id}
                className="gz-list-item"
                onClick={() => openPostModal(post)}
              >
                <div className="gz-list-meta">
                  <span
                    className="gz-post-tag"
                    style={{ background: typeColors[post.type] || typeColors.general }}
                  >
                    {post.type}
                  </span>
                  <span className="gz-post-time">{timeAgo(post.createdAt)}</span>
                </div>
                <p className="gz-list-content">{post.content}</p>
                {post.images && post.images.length > 0 && (
                  <img src={post.images[0]} alt="" className="gz-list-img" />
                )}
                <div className="gz-list-footer">
                  <span>
                    <Heart size={14} /> {post.likes?.length || 0}
                  </span>
                  <span>
                    <MessageCircle size={14} /> {post.comments?.length || 0}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {profileTab === 'saved' && savedItems.length > 0 && (
          <div className="gz-saved-items-section">
            <h4 className="gz-saved-subhead">
              <ShoppingBag size={16} /> Saved Market Listings ({savedItems.length})
            </h4>
            <div className="marketplace-grid gz-market-grid">
              {savedItems.map((item) => (
                <div key={item._id} className="market-card gz-market-card">
                  {item.images?.[0] && (
                    <div className="gz-market-thumb-wrap">
                      <img src={item.images[0]} alt={item.title} className="gz-market-thumb" />
                    </div>
                  )}
                  <div className="market-card-header">
                    <h3>{item.title}</h3>
                    <span className="market-price gz-price-pill">
                      <IndianRupee size={13} />
                      {item.price}
                    </span>
                  </div>
                  <p className="market-desc">{item.description}</p>
                  <div className="gz-market-footer">
                    <span>
                      by <strong>{item.seller?.username ? `@${item.seller.username}` : item.seller?.name}</strong>
                    </span>
                    <Link to="/marketplace" className="gz-dm-chip">
                      View in Market
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Profile;
