import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  MessageCircle,
  Shield,
  ArrowLeft,
  Grid3X3,
  Heart,
  Clock,
  X,
  ChevronLeft,
  ChevronRight,
  Send,
  Sparkles,
  Flame,
  Zap,
  Share2,
  Flag,
  Ban,
  CheckCircle2,
} from 'lucide-react';
import API from '../api';
import { useAuth } from '../context/AuthContext';
import SharePostModal from '../components/SharePostModal';
import ErrorBanner from '../components/ErrorBanner';

const typeColors = {
  help: '#ff4d6d',
  announcement: '#ffb703',
  event: '#a855f7',
  question: '#38bdf8',
  general: '#84cc16',
};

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
const PostModal = ({ post, user, profileRole, onClose, onPrev, onNext, hasPrev, hasNext }) => {
  const [likes, setLikes] = useState(post?.likes || []);
  const [comments, setComments] = useState(post?.comments || []);
  const [commentText, setCommentText] = useState('');
  const [liking, setLiking] = useState(false);
  const [commenting, setCommenting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportedOk, setReportedOk] = useState(false);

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
                {post.author?.profilePhoto && post.author.profilePhoto !== 'no-photo.jpg' ? (
                  <img src={post.author.profilePhoto} alt="" className="ig-avatar-img" />
                ) : (
                  (post.author?.name || 'U').charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <span className="ig-modal-author-name">
                  {post.author?.username ? `@${post.author.username}` : post.author?.name}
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
            {post.author?._id !== user?._id &&
              post.author?.role !== 'admin' &&
              profileRole !== 'admin' && (
              <button
                type="button"
                className="gz-modal-share-btn"
                disabled={reporting || reportedOk}
                onClick={async () => {
                  setReporting(true);
                  try {
                    await API.post(`/posts/${post._id}/report`, { reason: 'Reported from profile' });
                    setReportedOk(true);
                    window.dispatchEvent(new Event('localconnect:notifications-updated'));
                  } catch (err) {
                    console.error(err);
                  } finally {
                    setReporting(false);
                  }
                }}
                title="Report Post"
              >
                <Flag size={14} /> {reportedOk ? 'Reported' : 'Report'}
              </button>
            )}
          </div>

          {sharing && (
            <SharePostModal post={post} onClose={() => setSharing(false)} />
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

const UserProfile = () => {
  const { id } = useParams();
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [modalIndex, setModalIndex] = useState(null);
  const [banning, setBanning] = useState(false);
  const [fetchError, setFetchError] = useState('');

  const handleToggleBan = async () => {
    if (!profile?._id || banning) return;
    setBanning(true);
    try {
      const { data } = await API.put(`/admin/users/${profile._id}/ban`);
      setProfile((prev) => (prev ? { ...prev, status: data.user.status } : prev));
    } catch (err) {
      console.error(err);
    } finally {
      setBanning(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setFetchError('');
    try {
      const { data: userProfile } = await API.get(`/auth/users/${id}`);
      setProfile(userProfile);

      setLoadingPosts(true);
      const { data: userPosts } = await API.get(`/posts/user/${id}`);
      setPosts(userPosts);
    } catch (err) {
      console.error(err);
      if (err?.response?.status !== 404 && err?.response?.status !== 400) {
        setFetchError(err.friendlyMessage || 'Could not load profile. Please try again.');
      }
    } finally {
      setLoading(false);
      setLoadingPosts(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  if (loading) {
    return (
      <div className="gz-profile-page">
        <div className="page-loader">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="gz-profile-page">
        <button type="button" className="gz-back-pill" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> Back
        </button>
        <ErrorBanner message={fetchError} onRetry={fetchData} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="gz-empty-drops">
        <p>Neighbor not found.</p>
        <Link to="/people" className="btn btn-primary gz-cta-btn">
          Back to Block
        </Link>
      </div>
    );
  }

  const isOwnProfile = currentUser?._id === profile._id;
  const totalLikes = posts.reduce((s, p) => s + (p.likes?.length || 0), 0);
  const totalComments = posts.reduce((s, p) => s + (p.comments?.length || 0), 0);
  const memberSince = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString([], { month: 'short', year: 'numeric' })
    : '2026';

  return (
    <div className="gz-profile-page">
      <button type="button" className="gz-back-pill" onClick={() => navigate(-1)}>
        <ArrowLeft size={16} /> Back
      </button>

      {modalIndex !== null && (
        <PostModal
          post={posts[modalIndex]}
          user={currentUser}
          profileRole={profile?.role}
          onClose={() => setModalIndex(null)}
          onPrev={() => setModalIndex((i) => Math.max(0, i - 1))}
          onNext={() => setModalIndex((i) => Math.min(posts.length - 1, i + 1))}
          hasPrev={modalIndex > 0}
          hasNext={modalIndex < posts.length - 1}
        />
      )}

      <section className="gz-hero-card">
        <div className="gz-banner-mesh">
          <div className="gz-banner-grid-overlay" />
          <div className="gz-banner-top-pills">
            <span className="gz-sticker-pill">
              <Zap size={12} /> NEIGHBOR PROFILE
            </span>
          </div>
        </div>

        <div className="gz-hero-body">
          <div className="gz-avatar-cluster">
            <div className="gz-avatar-frame">
              {profile.profilePhoto && profile.profilePhoto !== 'no-photo.jpg' ? (
                <img src={profile.profilePhoto} alt={profile.name} />
              ) : (
                <span>{profile.name?.charAt(0)?.toUpperCase() || '?'}</span>
              )}
            </div>
          </div>

          <div className="gz-identity-col">
            <div className="gz-name-row">
              <h1>{profile.name}</h1>
              <span className={`gz-role-chip ${profile.role === 'admin' ? 'admin' : ''}`}>
                <Shield size={11} /> {profile.role || 'neighbor'}
              </span>
              {profile.status === 'banned' && (
                <span className="gz-banned-pill">
                  <Ban size={11} /> Banned
                </span>
              )}
            </div>

            <div className="gz-handle-row">
              {profile.username && (
                <span className="gz-handle-btn">@{profile.username}</span>
              )}
              {profile.location?.city && (
                <span className="gz-location-chip">
                  <MapPin size={12} />
                  {profile.location.area ? `${profile.location.area}, ` : ''}
                  {profile.location.city}
                </span>
              )}
            </div>
          </div>

          {!isOwnProfile && (
            <div className="gz-hero-actions">
              <Link
                to={`/messages?user=${profile._id}&name=${encodeURIComponent(profile.name)}&username=${encodeURIComponent(profile.username || '')}`}
                className="gz-btn-pill primary"
              >
                <MessageCircle size={16} /> Ping / DM
              </Link>
              {currentUser?.role === 'admin' && profile.role !== 'admin' && (
                <button
                  type="button"
                  className={`gz-btn-pill ${profile.status === 'banned' ? 'ghost' : 'danger'}`}
                  disabled={banning}
                  onClick={handleToggleBan}
                >
                  {profile.status === 'banned' ? (
                    <>
                      <CheckCircle2 size={15} /> {banning ? 'Updating...' : 'Unban User'}
                    </>
                  ) : (
                    <>
                      <Ban size={15} /> {banning ? 'Banning...' : 'Ban User'}
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="gz-bento-grid">
        <div className="gz-bento-card gz-bio-card">
          <div className="gz-bento-kicker">
            <Sparkles size={13} /> ABOUT
          </div>
          <p className={`gz-bio-copy ${!profile.bio ? 'empty' : ''}`}>
            {profile.bio || 'Keeping it mysterious — no bio dropped yet.'}
          </p>
          <div className="gz-bio-footer">
            <span>Joined {memberSince}</span>
            {profile.location?.pincode && <span>PIN {profile.location.pincode}</span>}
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

        <div className="gz-bento-card gz-stat-card" style={{ gridColumn: 'span 2' }}>
          <span className="gz-stat-num">{totalComments}</span>
          <span className="gz-stat-tag">
            <MessageCircle size={13} /> Yaps &amp; Replies
          </span>
        </div>
      </section>

      <div className="gz-posts-wrap">
        {loadingPosts ? (
          <div className="page-loader">
            <div className="spinner"></div>
          </div>
        ) : posts.length === 0 ? (
          <div className="gz-empty-drops">
            <Sparkles size={38} strokeWidth={1.3} />
            <h3>No drops yet</h3>
            <p>This neighbor hasn’t shared anything on the block yet.</p>
          </div>
        ) : (
          <div className="gz-posts-bento">
            {posts.map((post, idx) => {
              const hasImage = post.images && post.images.length > 0;
              const isFeatured = idx === 0 && posts.length >= 3;
              return (
                <div
                  key={post._id}
                  className={`gz-post-card ${isFeatured ? 'featured' : ''}`}
                  onClick={() => setModalIndex(idx)}
                >
                  {hasImage && <img src={post.images[0]} alt="" className="gz-post-img" />}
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
        )}
      </div>
    </div>
  );
};

export default UserProfile;
