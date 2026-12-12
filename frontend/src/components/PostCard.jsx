import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  Trash2,
  Send,
  MapPin,
  AlertTriangle,
  X,
  Download,
  Share2,
  MoreVertical,
  User,
  Copy,
  Bookmark,
  Edit3,
  Flag,
  Check,
  BarChart2,
  Globe,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import API from '../api';
import SharePostModal from './SharePostModal';

const typeColors = {
  help: '#ff4d6d',
  announcement: '#ffb703',
  event: '#a855f7',
  question: '#38bdf8',
  general: '#84cc16',
};

const REPORT_REASONS = [
  'Spam or misleading',
  'Harassment or hate speech',
  'Scam or fraud',
  'Inappropriate content',
];

const PostCard = ({ post, onDelete, onUpdate }) => {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [commentText, setCommentText] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [likes, setLikes] = useState(post.likes || []);
  const [comments, setComments] = useState(post.comments || []);
  const [poll, setPoll] = useState(post.poll || null);
  const [voting, setVoting] = useState(false);
  const [liking, setLiking] = useState(false);
  const [commenting, setCommenting] = useState(false);
  const [lightboxImg, setLightboxImg] = useState('');
  const [showShareModal, setShowShareModal] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Edit post state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    content: post.content || '',
    type: post.type || 'general',
    urgency: post.urgency || 'low',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Report modal state
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reportDone, setReportDone] = useState(false);

  const menuRef = useRef(null);

  useEffect(() => {
    setLikes(post.likes || []);
    setComments(post.comments || []);
    setPoll(post.poll || null);
  }, [post]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const isLiked = likes.includes(user?._id);
  const isAuthor = post.author?._id === user?._id;
  const canReport = !isAuthor && post.author?.role !== 'admin';
  const isSaved = (user?.savedPosts || []).some((id) => id === post._id);
  const tagColor = typeColors[post.type] || typeColors.general;

  const handleLike = async () => {
    if (liking || !user) return;
    setLiking(true);
    setLikes((prev) =>
      prev.includes(user._id) ? prev.filter((id) => id !== user._id) : [...prev, user._id]
    );
    try {
      const { data } = await API.put(`/posts/${post._id}/like`);
      setLikes(data);
      if (onUpdate) onUpdate(post._id, { likes: data });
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
      if (onUpdate) onUpdate(post._id, { comments: data });
    } catch (err) {
      console.error(err);
    } finally {
      setCommenting(false);
    }
  };

  const handleVote = async (optionIndex) => {
    if (voting || !user) return;
    setVoting(true);
    try {
      const { data } = await API.post(`/posts/${post._id}/vote`, { optionIndex });
      setPoll(data);
      if (onUpdate) onUpdate(post._id, { poll: data });
    } catch (err) {
      console.error(err);
    } finally {
      setVoting(false);
    }
  };

  const handleToggleSave = async () => {
    setShowMenu(false);
    try {
      const { data } = await API.post(`/posts/${post._id}/save`);
      updateProfile({ savedPosts: data.savedPosts });
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editForm.content.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      const { data } = await API.put(`/posts/${post._id}`, editForm);
      if (onUpdate) onUpdate(post._id, data);
      setShowEditModal(false);
    } catch (err) {
      console.error(err);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (reporting) return;
    setReporting(true);
    const finalReason =
      reportReason === 'Other' && customReason.trim() ? customReason.trim() : reportReason;
    try {
      await API.post(`/posts/${post._id}/report`, { reason: finalReason });
      setReportDone(true);
      window.dispatchEvent(new Event('localconnect:notifications-updated'));
      setTimeout(() => {
        setShowReportModal(false);
        setReportDone(false);
        setCustomReason('');
      }, 1400);
    } catch (err) {
      console.error(err);
    } finally {
      setReporting(false);
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await API.delete(`/posts/${post._id}`);
      setShowDeleteConfirm(false);
      if (onDelete) onDelete(post._id);
    } catch (err) {
      console.error(err);
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyText = async () => {
    setShowMenu(false);
    if (!post.content) return;
    try {
      await navigator.clipboard.writeText(post.content);
    } catch {
      // ignore
    }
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

  const totalPollVotes = (poll?.options || []).reduce(
    (sum, opt) => sum + (opt.votes?.length || 0),
    0
  );

  return (
    <article
      className={`post-card gz-post-feed-card ${post.urgency === 'critical' ? 'gz-critical-post' : ''} ${showMenu ? 'menu-open' : ''}`}
    >
      <div className="post-header">
        <div className="post-author-info">
          <Link to={`/user/${post.author?._id}`} className="post-avatar-link">
            <div className="gz-feed-avatar-ring">
              <div className="post-avatar">
                {post.author?.profilePhoto && post.author.profilePhoto !== 'no-photo.jpg' ? (
                  <img src={post.author.profilePhoto} alt="" className="ig-avatar-img" />
                ) : (
                  post.author?.name?.charAt(0)?.toUpperCase() || '?'
                )}
              </div>
            </div>
          </Link>
          <div className="post-author-meta">
            <Link to={`/user/${post.author?._id}`} className="post-author-link">
              <span className="post-author-name">
                {post.author?.username ? `@${post.author.username}` : post.author?.name || 'Unknown User'}
              </span>
            </Link>
            <div className="post-meta-sub">
              {post.author?.role === 'admin' ? (
                <span className="post-location">
                  <Globe size={11} /> Everyone ·{' '}
                </span>
              ) : (
                post.location?.city && (
                  <span className="post-location">
                    <MapPin size={11} /> {post.location.city} ·{' '}
                  </span>
                )
              )}
              <span className="post-time">{timeAgo(post.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="post-header-actions">
          {post.author?.role === 'admin' && (
            <span className="gz-admin-global-chip">
              <Shield size={11} /> Admin · Global
            </span>
          )}
          {(post.urgency === 'high' || post.urgency === 'critical') && (
            <span className="gz-urgency-chip">
              <AlertTriangle size={11} /> {post.urgency}
            </span>
          )}
          <span
            className="gz-feed-type-pill"
            style={{ background: `${tagColor}22`, borderColor: `${tagColor}66`, color: tagColor }}
          >
            {post.type}
          </span>
          <div className="chat-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="post-more-btn"
              onClick={() => setShowMenu((prev) => !prev)}
              title="More options"
            >
              <MoreVertical size={17} />
            </button>

            {showMenu && (
              <div className="chat-header-dropdown">
                <button type="button" className="chat-dropdown-item" onClick={handleToggleSave}>
                  <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
                  <span>{isSaved ? 'Unsave drop' : 'Save drop'}</span>
                </button>
                <button
                  type="button"
                  className="chat-dropdown-item"
                  onClick={() => {
                    setShowMenu(false);
                    setShowShareModal(true);
                  }}
                >
                  <Share2 size={15} />
                  <span>Share to chat</span>
                </button>
                {post.author?._id && (
                  <button
                    type="button"
                    className="chat-dropdown-item"
                    onClick={() => {
                      setShowMenu(false);
                      navigate(`/user/${post.author._id}`);
                    }}
                  >
                    <User size={15} />
                    <span>View profile</span>
                  </button>
                )}
                {post.content && (
                  <button type="button" className="chat-dropdown-item" onClick={handleCopyText}>
                    <Copy size={15} />
                    <span>Copy text</span>
                  </button>
                )}
                {isAuthor && (
                  <button
                    type="button"
                    className="chat-dropdown-item"
                    onClick={() => {
                      setShowMenu(false);
                      setEditForm({
                        content: post.content || '',
                        type: post.type || 'general',
                        urgency: post.urgency || 'low',
                      });
                      setShowEditModal(true);
                    }}
                  >
                    <Edit3 size={15} />
                    <span>Edit post</span>
                  </button>
                )}
                {canReport && (
                  <button
                    type="button"
                    className="chat-dropdown-item danger"
                    onClick={() => {
                      setShowMenu(false);
                      setShowReportModal(true);
                    }}
                  >
                    <Flag size={15} />
                    <span>Report post</span>
                  </button>
                )}
                {(isAuthor || user?.role === 'admin') && (
                  <button
                    type="button"
                    className="chat-dropdown-item danger"
                    onClick={() => {
                      setShowMenu(false);
                      setShowDeleteConfirm(true);
                    }}
                  >
                    <Trash2 size={15} />
                    <span>Delete post</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="post-body">
        <p className="post-text">{post.content}</p>
      </div>

      {poll && poll.options?.length >= 2 && (
        <div className="gz-poll-box">
          {poll.question && (
            <div className="gz-poll-question">
              <BarChart2 size={14} />
              <span>{poll.question}</span>
            </div>
          )}
          <div className="gz-poll-options">
            {poll.options.map((opt, idx) => {
              const voteCount = opt.votes?.length || 0;
              const pct = totalPollVotes > 0 ? Math.round((voteCount / totalPollVotes) * 100) : 0;
              const votedByMe = (opt.votes || []).some((id) => id === user?._id);
              return (
                <button
                  key={idx}
                  type="button"
                  className={`gz-poll-opt-btn ${votedByMe ? 'voted' : ''}`}
                  onClick={() => handleVote(idx)}
                  disabled={voting}
                >
                  <div className="gz-poll-fill" style={{ width: `${pct}%` }} />
                  <span className="gz-poll-opt-text">
                    {votedByMe && <Check size={13} />}
                    {opt.text}
                  </span>
                  <span className="gz-poll-opt-pct">
                    {pct}% ({voteCount})
                  </span>
                </button>
              );
            })}
          </div>
          <span className="gz-poll-total">
            {totalPollVotes} {totalPollVotes === 1 ? 'vote' : 'votes'}
          </span>
        </div>
      )}

      {post.images && post.images.length > 0 && (
        <div className="post-media-container gz-feed-media">
          {post.images.map((img, i) => (
            <img
              key={i}
              src={img}
              alt=""
              className="post-media-img"
              style={{ cursor: 'zoom-in' }}
              onClick={() => setLightboxImg(img)}
            />
          ))}
        </div>
      )}

      {lightboxImg && (
        <div className="chat-lightbox-overlay" onClick={() => setLightboxImg('')}>
          <div className="chat-lightbox-topbar" onClick={(e) => e.stopPropagation()}>
            <a href={lightboxImg} download className="chat-lightbox-action" title="Download">
              <Download size={18} />
            </a>
            <button type="button" className="chat-lightbox-action" onClick={() => setLightboxImg('')} title="Close">
              <X size={20} />
            </button>
          </div>
          <div className="chat-lightbox-content" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxImg} alt="Full view" className="chat-lightbox-img" />
          </div>
        </div>
      )}

      <div className="post-interactions">
        <div className="interaction-icons gz-interaction-row">
          <button
            className={`gz-react-pill ${isLiked ? 'liked' : ''}`}
            onClick={handleLike}
            disabled={liking}
          >
            <Heart
              size={17}
              fill={isLiked ? '#ec4899' : 'none'}
              color={isLiked ? '#ec4899' : 'currentColor'}
            />
            <span>{likes.length}</span>
          </button>
          <button className="gz-react-pill" onClick={() => setShowComments(!showComments)}>
            <MessageCircle size={17} />
            <span>{comments.length}</span>
          </button>
          <button
            type="button"
            className="gz-react-pill"
            onClick={() => setShowShareModal(true)}
            title="Share to Chat"
          >
            <Share2 size={16} />
            <span>Share</span>
          </button>
          <button
            type="button"
            className={`gz-react-pill ${isSaved ? 'saved' : ''}`}
            onClick={handleToggleSave}
            style={{ marginLeft: 'auto' }}
            title={isSaved ? 'Saved' : 'Save drop'}
          >
            <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
          {canReport && (
            <button
              type="button"
              className="gz-react-pill"
              onClick={() => setShowReportModal(true)}
              title="Report post"
            >
              <Flag size={14} />
            </button>
          )}
        </div>

        {showShareModal && (
          <SharePostModal post={post} onClose={() => setShowShareModal(false)} />
        )}

        {showEditModal && (
          <div className="chat-confirm-overlay" onClick={() => !savingEdit && setShowEditModal(false)}>
            <form
              className="chat-confirm-modal gz-edit-post-modal"
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleEditSubmit}
            >
              <h4>Edit Post</h4>
              <textarea
                rows={3}
                value={editForm.content}
                onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
                required
              />
              <div className="gz-edit-post-selects">
                <select
                  value={editForm.type}
                  onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                >
                  <option value="general">General</option>
                  <option value="help">Help Needed</option>
                  <option value="announcement">Announcement</option>
                  <option value="event">Event</option>
                  <option value="question">Question</option>
                </select>
                <select
                  value={editForm.urgency}
                  onChange={(e) => setEditForm({ ...editForm, urgency: e.target.value })}
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div className="chat-confirm-actions">
                <button type="submit" className="btn btn-primary gz-cta-btn" disabled={savingEdit}>
                  {savingEdit ? 'Saving...' : 'Save changes'}
                </button>
                <button
                  type="button"
                  className="chat-confirm-btn cancel"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {canReport && showReportModal && (
          <div className="chat-confirm-overlay" onClick={() => !reporting && setShowReportModal(false)}>
            <form
              className="chat-confirm-modal"
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleReportSubmit}
            >
              <h4>Report post</h4>
              {reportDone ? (
                <p style={{ color: '#4ade80' }}>Thanks! Reported for admin review.</p>
              ) : (
                <>
                  <p>Why are you reporting this post?</p>
                  <div className="gz-report-reasons">
                    {[...REPORT_REASONS, 'Other'].map((r) => (
                      <label key={r} className="gz-report-option">
                        <input
                          type="radio"
                          name={`report-${post._id}`}
                          checked={reportReason === r}
                          onChange={() => setReportReason(r)}
                        />
                        <span>{r}</span>
                      </label>
                    ))}
                  </div>
                  {reportReason === 'Other' && (
                    <input
                      type="text"
                      className="share-note-input"
                      style={{ marginBottom: 12 }}
                      placeholder="Write reason..."
                      value={customReason}
                      onChange={(e) => setCustomReason(e.target.value)}
                      required
                    />
                  )}
                  <div className="chat-confirm-actions">
                    <button type="submit" className="chat-confirm-btn danger" disabled={reporting}>
                      {reporting ? 'Submitting...' : 'Submit Report'}
                    </button>
                    <button
                      type="button"
                      className="chat-confirm-btn cancel"
                      onClick={() => setShowReportModal(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        )}

        {showDeleteConfirm && (
          <div className="chat-confirm-overlay" onClick={() => !deleting && setShowDeleteConfirm(false)}>
            <div className="chat-confirm-modal" onClick={(e) => e.stopPropagation()}>
              <h4>Delete this post?</h4>
              <p>This post will be permanently removed from the community feed.</p>
              <div className="chat-confirm-actions">
                <button
                  type="button"
                  className="chat-confirm-btn danger"
                  disabled={deleting}
                  onClick={handleDelete}
                >
                  {deleting ? 'Deleting...' : 'Delete post'}
                </button>
                <button
                  type="button"
                  className="chat-confirm-btn cancel"
                  disabled={deleting}
                  onClick={() => setShowDeleteConfirm(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {showComments && (
          <div className="post-comments-section">
            <div className="comments-list">
              {comments.map((c, i) => (
                <div key={i} className="comment-item">
                  <span className="comment-username">
                    {c.user?.username ? `@${c.user.username}` : c.user?.name || 'User'}
                  </span>
                  <span className="comment-body">{c.text}</span>
                </div>
              ))}
            </div>
            <form className="comment-input-row" onSubmit={handleComment}>
              <input
                type="text"
                placeholder="Drop a reply..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <button type="submit" disabled={!commentText.trim() || commenting}>
                <Send size={14} />
              </button>
            </form>
          </div>
        )}
      </div>
    </article>
  );
};

export default PostCard;
