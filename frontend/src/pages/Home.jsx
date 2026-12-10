import { useState, useEffect } from 'react';
import {
  PlusCircle,
  Sparkles,
  Send,
  MapPin,
  Globe,
  Navigation,
  Flame,
  X,
  Search,
  BarChart2,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import API from '../api';
import { useAuth } from '../context/AuthContext';
import PostCard from '../components/PostCard';
import LocationBanner from '../components/LocationBanner';
import ImageUpload from '../components/ImageUpload';

const postTypes = [
  { id: 'all', label: 'All Drops' },
  { id: 'general', label: 'General' },
  { id: 'help', label: 'Help' },
  { id: 'announcement', label: 'Alerts' },
  { id: 'event', label: 'Events' },
  { id: 'question', label: 'Q&A' },
];

const scopeLabels = {
  pincode: { icon: <Navigation size={14} />, text: 'your block', color: '#10b981' },
  city: { icon: <MapPin size={14} />, text: 'your city', color: '#f59e0b' },
  all: { icon: <Globe size={14} />, text: 'everywhere', color: '#a78bfa' },
};

const Home = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [newPost, setNewPost] = useState({ content: '', type: 'general', urgency: 'low', images: [] });
  const [creating, setCreating] = useState(false);
  const [scope, setScope] = useState('all');
  const [scopeLocation, setScopeLocation] = useState(null);
  const [dismissedSos, setDismissedSos] = useState(false);

  const fetchPosts = async (searchTerm = search) => {
    setLoading(true);
    try {
      const params = {};
      if (filterType !== 'all') params.type = filterType;
      if (searchTerm.trim()) params.search = searchTerm.trim();
      const { data } = await API.get('/posts', { params });
      setPosts(data.posts || data);
      setScope(data.scope || 'all');
      setScopeLocation(data.location || null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPosts(search);
    }, 220);
    return () => clearTimeout(timer);
  }, [filterType, search]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!newPost.content.trim()) return;
    setCreating(true);
    try {
      const payload = { ...newPost };
      if (showPollBuilder) {
        const cleanOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
        if (cleanOpts.length >= 2) {
          payload.poll = { question: pollQuestion.trim(), options: cleanOpts };
        }
      }
      await API.post('/posts', payload);
      setNewPost({ content: '', type: 'general', urgency: 'low', images: [] });
      setShowPollBuilder(false);
      setPollQuestion('');
      setPollOptions(['', '']);
      setShowCreate(false);
      fetchPosts(search);
    } catch (err) {
      console.error(err);
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = (postId) => {
    setPosts((prev) => prev.filter((p) => p._id !== postId));
  };

  const handleUpdatePost = (postId, updates) => {
    setPosts((prev) => prev.map((p) => (p._id === postId ? { ...p, ...updates } : p)));
  };

  const criticalPosts = posts.filter((p) => p.urgency === 'critical');
  const scopeInfo = scopeLabels[scope] || scopeLabels.all;

  return (
    <div className="home-page gz-page-wrap">
      <LocationBanner />

      <div className="gz-page-hero">
        <div className="gz-hero-text">
          <span className="gz-kicker-chip">
            <Flame size={13} /> LIVE FEED
          </span>
          <h2>What’s popping on your block</h2>
          {user?.location?.city && (
            <p className="gz-hero-sub">
              <MapPin size={14} /> {user.location.area ? `${user.location.area}, ` : ''}
              {user.location.city}
              {user.location.pincode ? ` · ${user.location.pincode}` : ''}
            </p>
          )}
        </div>
        <button
          className={`btn gz-cta-btn ${showCreate ? 'gz-btn-muted' : 'btn-primary'}`}
          onClick={() => setShowCreate(!showCreate)}
        >
          {showCreate ? <><X size={18} /> Close</> : <><PlusCircle size={18} /> Drop Post</>}
        </button>
      </div>

      {/* Pinned Critical SOS Block Alert */}
      {!dismissedSos && criticalPosts.length > 0 && (
        <div className="gz-sos-banner">
          <div className="gz-sos-left">
            <span className="gz-sos-badge">
              <AlertTriangle size={14} /> URGENT BLOCK ALERT
            </span>
            <p>{criticalPosts[0].content}</p>
            <small>
              Posted by{' '}
              {criticalPosts[0].author?.username
                ? `@${criticalPosts[0].author.username}`
                : criticalPosts[0].author?.name || 'Neighbor'}
              {criticalPosts.length > 1 ? ` · +${criticalPosts.length - 1} more urgent` : ''}
            </small>
          </div>
          <button
            type="button"
            className="gz-search-clear"
            onClick={() => setDismissedSos(true)}
            title="Dismiss banner"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {showCreate && (
        <form className="create-post-card gz-composer-card" onSubmit={handleCreatePost}>
          <div className="gz-composer-top">
            <Sparkles size={15} />
            <span>
              {user?.role === 'admin'
                ? 'Broadcast a global post to everyone on LocalConnect'
                : 'Drop something for your neighbors'}
            </span>
          </div>
          <textarea
            placeholder="Spill the tea, ask a question, or shout out an event..."
            value={newPost.content}
            onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
            rows={3}
            required
          />
          <div className="create-post-options">
            <select
              value={newPost.type}
              onChange={(e) => setNewPost({ ...newPost, type: e.target.value })}
            >
              <option value="general">General</option>
              <option value="help">Help Needed</option>
              <option value="announcement">Announcement</option>
              <option value="event">Event</option>
              <option value="question">Question</option>
            </select>
            <select
              value={newPost.urgency}
              onChange={(e) => setNewPost({ ...newPost, urgency: e.target.value })}
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical (SOS)</option>
            </select>
            <button
              type="button"
              className={`btn btn-secondary btn-small ${showPollBuilder ? 'active-poll-btn' : ''}`}
              onClick={() => setShowPollBuilder((prev) => !prev)}
            >
              <BarChart2 size={15} /> {showPollBuilder ? 'Remove Poll' : 'Add Poll'}
            </button>
            <button type="submit" className="btn btn-primary gz-cta-btn" disabled={creating}>
              {creating ? <span className="spinner-small"></span> : <><Send size={16} /> Drop It</>}
            </button>
          </div>

          {showPollBuilder && (
            <div className="gz-poll-builder">
              <input
                type="text"
                placeholder="Poll question (optional)"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
              />
              <div className="gz-poll-builder-opts">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="gz-poll-builder-row">
                    <input
                      type="text"
                      placeholder={`Option ${idx + 1}`}
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) => prev.map((o, i) => (i === idx ? e.target.value : o)))
                      }
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        className="gz-search-clear"
                        onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  className="gz-add-poll-opt"
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                >
                  <Plus size={14} /> Add Option
                </button>
              )}
            </div>
          )}

          <ImageUpload
            multiple
            label="Add Photos"
            onUpload={(urls) =>
              setNewPost({
                ...newPost,
                images: [...newPost.images, ...(Array.isArray(urls) ? urls : [urls])],
              })
            }
          />
        </form>
      )}

      <div className="gz-feed-controls">
        <div className="gz-filter-scroll">
          {postTypes.map((t) => (
            <button
              key={t.id}
              className={`gz-filter-chip ${filterType === t.id ? 'active' : ''}`}
              onClick={() => setFilterType(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="gz-search-pill feed-search">
          <Search className="gz-search-icon" size={15} />
          <input
            type="text"
            placeholder="Search posts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="gz-search-clear" onClick={() => setSearch('')}>
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {!loading && posts.length > 0 && (
        <div className="scope-indicator gz-scope-pill" style={{ borderColor: scopeInfo.color }}>
          <span style={{ color: scopeInfo.color }}>{scopeInfo.icon}</span>
          <span>
            Showing <strong>{posts.length}</strong> drop{posts.length !== 1 ? 's' : ''} from{' '}
            <strong style={{ color: scopeInfo.color }}>
              {scopeLocation && !search ? `${scopeLocation} (${scopeInfo.text})` : scopeInfo.text}
            </strong>
          </span>
        </div>
      )}

      {loading ? (
        <div className="posts-list">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton-post">
              <div className="skeleton-header">
                <div className="skeleton skeleton-avatar" />
                <div className="skeleton-meta">
                  <div className="skeleton skeleton-line medium" />
                  <div className="skeleton skeleton-line short" />
                </div>
              </div>
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-image" />
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="gz-empty-drops">
          <Sparkles size={38} strokeWidth={1.3} />
          <h3>{search ? 'No matching posts' : 'Quiet on the block'}</h3>
          <p>
            {search
              ? `No posts matched "${search}".`
              : 'No drops yet — be the first to post something for your neighbors!'}
          </p>
        </div>
      ) : (
        <div className="posts-list">
          {posts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              onDelete={handleDelete}
              onUpdate={handleUpdatePost}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default Home;
