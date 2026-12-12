import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Flag, Users, Trash2, CheckCircle2, Ban, Search, ShoppingBag } from 'lucide-react';
import API from '../api';
import { useAuth } from '../context/AuthContext';
import ErrorBanner from '../components/ErrorBanner';

const Admin = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState('reports'); // 'reports' | 'users'
  const [reportedPosts, setReportedPosts] = useState([]);
  const [reportedItems, setReportedItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [fetchError, setFetchError] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchAdminData();
    } else {
      setLoading(false);
    }
  }, [user?.role]);

  const fetchAdminData = async () => {
    setLoading(true);
    setFetchError('');
    try {
      const [repRes, usrRes] = await Promise.all([
        API.get('/admin/reports'),
        API.get('/admin/users'),
      ]);
      if (Array.isArray(repRes.data)) {
        setReportedPosts(repRes.data);
        setReportedItems([]);
      } else {
        setReportedPosts(repRes.data?.posts || []);
        setReportedItems(repRes.data?.items || []);
      }
      setUsers(usrRes.data || []);
    } catch (err) {
      console.error(err);
      setFetchError(err.friendlyMessage || 'Could not load moderation data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDismissReport = async (id, type = 'post') => {
    setActionError('');
    try {
      await API.put(`/admin/reports/${id}/dismiss`, null, { params: { type } });
      if (type === 'item') {
        setReportedItems((prev) => prev.filter((i) => i._id !== id));
      } else {
        setReportedPosts((prev) => prev.filter((p) => p._id !== id));
      }
      window.dispatchEvent(new Event('localconnect:notifications-updated'));
    } catch (err) {
      console.error(err);
      setActionError(err.friendlyMessage || 'Failed to dismiss report.');
    }
  };

  const handleDeletePost = async (postId) => {
    setActionError('');
    try {
      await API.delete(`/posts/${postId}`);
      setReportedPosts((prev) => prev.filter((p) => p._id !== postId));
      window.dispatchEvent(new Event('localconnect:notifications-updated'));
    } catch (err) {
      console.error(err);
      setActionError(err.friendlyMessage || 'Failed to remove post.');
    }
  };

  const handleDeleteItem = async (itemId) => {
    setActionError('');
    try {
      await API.delete(`/marketplace/${itemId}`);
      setReportedItems((prev) => prev.filter((i) => i._id !== itemId));
      window.dispatchEvent(new Event('localconnect:notifications-updated'));
    } catch (err) {
      console.error(err);
      setActionError(err.friendlyMessage || 'Failed to remove listing.');
    }
  };

  const handleToggleBan = async (userId) => {
    if (!userId) return;
    setActionError('');
    try {
      const { data } = await API.put(`/admin/users/${userId}/ban`);
      const nextStatus = data.user.status;
      const nextBannedAt = data.user.bannedAt || null;
      setUsers((prev) =>
        prev.map((u) =>
          u._id === userId ? { ...u, status: nextStatus, bannedAt: nextBannedAt } : u
        )
      );
      setReportedPosts((prev) =>
        prev.map((p) =>
          p.author?._id === userId
            ? { ...p, author: { ...p.author, status: nextStatus } }
            : p
        )
      );
      setReportedItems((prev) =>
        prev.map((i) =>
          i.seller?._id === userId
            ? { ...i, seller: { ...i.seller, status: nextStatus } }
            : i
        )
      );
    } catch (err) {
      console.error(err);
      setActionError(err.friendlyMessage || 'Failed to update ban status.');
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="gz-empty-drops">
        <Shield size={40} strokeWidth={1.3} />
        <h3>Admin Access Only</h3>
        <p>This moderation dashboard is restricted to community admins.</p>
        <Link to="/" className="btn btn-primary gz-cta-btn">
          Back to Feed
        </Link>
      </div>
    );
  }

  const totalReports = reportedPosts.length + reportedItems.length;
  const filteredUsers = users.filter(
    (u) =>
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.username?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="gz-page-wrap">
      <div className="gz-page-hero">
        <div className="gz-hero-text">
          <span className="gz-kicker-chip">
            <Shield size={13} /> MODERATION
          </span>
          <h2>Admin Control Room</h2>
          <p className="gz-hero-sub">Review flagged posts, listings, and manage members</p>
        </div>

        <div className="gz-profile-section-tabs" style={{ margin: 0 }}>
          <button
            type="button"
            className={`gz-section-tab ${tab === 'reports' ? 'active' : ''}`}
            onClick={() => setTab('reports')}
          >
            <Flag size={15} /> Reported Posts ({totalReports})
          </button>
          <button
            type="button"
            className={`gz-section-tab ${tab === 'users' ? 'active' : ''}`}
            onClick={() => setTab('users')}
          >
            <Users size={15} /> Users ({users.length})
          </button>
        </div>
      </div>

      {actionError && <ErrorBanner message={actionError} />}

      {loading ? (
        <div className="page-loader">
          <div className="spinner" />
        </div>
      ) : fetchError ? (
        <ErrorBanner message={fetchError} onRetry={fetchAdminData} />
      ) : tab === 'reports' ? (
        totalReports === 0 ? (
          <div className="gz-empty-drops">
            <CheckCircle2 size={38} strokeWidth={1.3} />
            <h3>No reported content</h3>
            <p>Everything on the block looks clean right now.</p>
          </div>
        ) : (
          <div className="gz-admin-list">
            {reportedPosts.map((post) => (
              <div key={post._id} className="gz-admin-card">
                <div className="gz-admin-card-top">
                  <div>
                    <strong>
                      {post.author?.username ? `@${post.author.username}` : post.author?.name || 'User'}
                    </strong>
                    <span className="gz-admin-badge">{post.reports?.length || 0} reports · Post</span>
                    {post.author?.status === 'banned' && (
                      <span className="gz-admin-badge" style={{ marginLeft: 6 }}>
                        Banned
                      </span>
                    )}
                  </div>
                  <div className="gz-admin-actions">
                    <button
                      type="button"
                      className="gz-btn-outline"
                      onClick={() => handleDismissReport(post._id, 'post')}
                    >
                      <CheckCircle2 size={14} /> Dismiss
                    </button>
                    {post.author?._id && post.author._id !== user?._id && (
                      <button
                        type="button"
                        className={`btn btn-small ${post.author?.status === 'banned' ? 'btn-secondary' : 'btn-danger'}`}
                        onClick={() => handleToggleBan(post.author._id)}
                      >
                        <Ban size={14} /> {post.author?.status === 'banned' ? 'Unban' : 'Ban User'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-small btn-danger"
                      onClick={() => handleDeletePost(post._id)}
                    >
                      <Trash2 size={14} /> Remove Post
                    </button>
                  </div>
                </div>
                <p className="gz-admin-post-body">{post.content}</p>
                <div className="gz-admin-reasons">
                  {(post.reports || []).map((r, i) => (
                    <span key={i} className="gz-reason-chip">
                      {r.reason} {r.user?.username ? `by @${r.user.username}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            ))}

            {reportedItems.map((item) => (
              <div key={item._id} className="gz-admin-card">
                <div className="gz-admin-card-top">
                  <div>
                    <strong>
                      <ShoppingBag size={13} style={{ display: 'inline', marginRight: 4 }} />
                      {item.title}
                    </strong>
                    <span className="gz-admin-badge">{item.reports?.length || 0} reports · Market</span>
                    {item.seller?.status === 'banned' && (
                      <span className="gz-admin-badge" style={{ marginLeft: 6 }}>
                        Banned
                      </span>
                    )}
                  </div>
                  <div className="gz-admin-actions">
                    <button
                      type="button"
                      className="gz-btn-outline"
                      onClick={() => handleDismissReport(item._id, 'item')}
                    >
                      <CheckCircle2 size={14} /> Dismiss
                    </button>
                    {item.seller?._id && item.seller._id !== user?._id && (
                      <button
                        type="button"
                        className={`btn btn-small ${item.seller?.status === 'banned' ? 'btn-secondary' : 'btn-danger'}`}
                        onClick={() => handleToggleBan(item.seller._id)}
                      >
                        <Ban size={14} /> {item.seller?.status === 'banned' ? 'Unban' : 'Ban Seller'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-small btn-danger"
                      onClick={() => handleDeleteItem(item._id)}
                    >
                      <Trash2 size={14} /> Remove Listing
                    </button>
                  </div>
                </div>
                <p className="gz-admin-post-body">{item.description}</p>
                <div className="gz-admin-reasons">
                  {(item.reports || []).map((r, i) => (
                    <span key={i} className="gz-reason-chip">
                      {r.reason} {r.user?.username ? `by @${r.user.username}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <>
          <div className="gz-search-pill">
            <Search size={15} className="gz-search-icon" />
            <input
              type="text"
              placeholder="Search users by name, @handle, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="gz-admin-list">
            {filteredUsers.map((u) => (
              <div key={u._id} className="gz-admin-card user-row">
                <div>
                  <strong>{u.name}</strong>{' '}
                  {u.username && <span className="gz-person-handle">@{u.username}</span>}
                  <div className="gz-hero-sub" style={{ marginTop: 2 }}>
                    {u.email} · {u.role} ·{' '}
                    <span style={{ color: u.status === 'banned' ? '#f87171' : '#4ade80' }}>
                      {u.status}
                    </span>
                    {u.status === 'banned' && u.bannedAt && (() => {
                      const msLeft = Math.max(0, new Date(u.bannedAt).getTime() + 7 * 24 * 60 * 60 * 1000 - Date.now());
                      const daysLeft = Math.ceil(msLeft / (24 * 60 * 60 * 1000));
                      return ` · Auto-deletes in ${daysLeft}d`;
                    })()}
                    {u.warningsCount > 0 ? ` · ${u.warningsCount} warning${u.warningsCount > 1 ? 's' : ''}` : ''}
                  </div>
                </div>
                {u.role !== 'admin' && (
                  <button
                    type="button"
                    className={`btn btn-small ${u.status === 'banned' ? 'btn-secondary' : 'btn-danger'}`}
                    onClick={() => handleToggleBan(u._id)}
                  >
                    <Ban size={14} /> {u.status === 'banned' ? 'Unban' : 'Ban'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default Admin;
