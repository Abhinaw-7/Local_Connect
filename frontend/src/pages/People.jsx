import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, MessageCircle, Users, Zap, Globe, X, Ban, CheckCircle2 } from 'lucide-react';
import API from '../api';
import { useAuth } from '../context/AuthContext';
import ErrorBanner from '../components/ErrorBanner';

const People = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState('all'); // 'all' | 'block' | 'outside'
  const [banningId, setBanningId] = useState('');
  const [fetchError, setFetchError] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers(search);
    }, 220);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchUsers = async (term = '') => {
    setLoading(true);
    setFetchError('');
    try {
      const { data } = await API.get('/auth/users', {
        params: term.trim() ? { search: term.trim() } : {},
      });
      setUsers(data);
    } catch (err) {
      console.error(err);
      setFetchError(err.friendlyMessage || 'Could not load community directory. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleBan = async (userId) => {
    if (!userId || banningId) return;
    setBanningId(userId);
    setActionError('');
    try {
      const { data } = await API.put(`/admin/users/${userId}/ban`);
      setUsers((prev) =>
        prev.map((u) => (u._id === userId ? { ...u, status: data.user.status } : u))
      );
    } catch (err) {
      console.error(err);
      setActionError(err.friendlyMessage || 'Could not update user status. Please try again.');
    } finally {
      setBanningId('');
    }
  };

  const myPincode = currentUser?.location?.pincode?.trim();
  const myCity = currentUser?.location?.city?.trim()?.toLowerCase();

  const isSameBlock = (u) => {
    if (myPincode && u.location?.pincode) {
      return u.location.pincode.trim() === myPincode;
    }
    if (myCity && u.location?.city) {
      return u.location.city.trim().toLowerCase() === myCity;
    }
    return false;
  };

  const filteredUsers = users.filter((u) => {
    const local = isSameBlock(u);
    if (scopeFilter === 'block') return local;
    if (scopeFilter === 'outside') return !local;
    return true;
  });

  const sortedUsers = [...filteredUsers].sort((a, b) => {
    const aLocal = isSameBlock(a);
    const bLocal = isSameBlock(b);
    if (aLocal && !bLocal) return -1;
    if (!aLocal && bLocal) return 1;
    return 0;
  });

  return (
    <div className="ig-people-page gz-page-wrap">
      <div className="gz-page-hero">
        <div className="gz-hero-text">
          <span className="gz-kicker-chip">
            <Globe size={13} /> GLOBAL &amp; LOCAL DIRECTORY
          </span>
          <h2>Discover People</h2>
          <p className="gz-hero-sub">
            Search anyone inside or outside your block by name, @handle, city, or pincode
          </p>
        </div>

        <div className="gz-search-pill">
          <Search className="gz-search-icon" size={16} />
          <input
            type="text"
            placeholder="Name, @handle, city, or pincode..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="gz-search-clear"
              onClick={() => setSearch('')}
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="gz-filter-scroll">
        {[
          { id: 'all', label: 'Everyone' },
          { id: 'block', label: 'My Block' },
          { id: 'outside', label: 'Outside Block' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`gz-filter-chip ${scopeFilter === tab.id ? 'active' : ''}`}
            onClick={() => setScopeFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {actionError && <ErrorBanner message={actionError} />}

      {loading ? (
        <div className="page-loader">
          <div className="spinner"></div>
        </div>
      ) : fetchError ? (
        <ErrorBanner message={fetchError} onRetry={() => fetchUsers(search)} />
      ) : sortedUsers.length === 0 ? (
        <div className="gz-empty-drops">
          <Users size={38} strokeWidth={1.3} />
          <h3>No people found</h3>
          <p>
            {search
              ? `No results matched "${search}" in this filter.`
              : 'No users found in this filter yet.'}
          </p>
        </div>
      ) : (
        <div className="gz-people-grid">
          {sortedUsers.map((u) => {
            const isLocal = isSameBlock(u);
            const handle = u.username || u.name?.toLowerCase().replace(/\s+/g, '_');
            const locText = [u.location?.area, u.location?.city].filter(Boolean).join(', ');

            return (
              <div key={u._id} className={`gz-person-card ${isLocal ? 'neighbor' : ''}`}>
                <div className="gz-person-top">
                  <Link to={`/user/${u._id}`} className="gz-person-avatar-wrap">
                    <div className={`gz-person-avatar-ring ${isLocal ? 'neighbor' : ''}`}>
                      <div className="gz-person-avatar">
                        {u.profilePhoto && u.profilePhoto !== 'no-photo.jpg' ? (
                          <img src={u.profilePhoto} alt={u.name} />
                        ) : (
                          u.name?.charAt(0).toUpperCase()
                        )}
                      </div>
                    </div>
                  </Link>
                  {u.status === 'banned' ? (
                    <span className="gz-banned-pill">
                      <Ban size={11} /> Banned
                    </span>
                  ) : isLocal ? (
                    <span className="gz-neighbor-pill">
                      <Zap size={11} /> Neighbor
                    </span>
                  ) : (
                    <span className="gz-outside-pill">
                      <Globe size={11} /> Out of block
                    </span>
                  )}
                </div>

                <Link to={`/user/${u._id}`} className="gz-person-identity">
                  <h3>{u.name}</h3>
                  <span className="gz-person-handle">@{handle}</span>
                </Link>

                <div className="gz-person-meta">
                  {locText || u.location?.pincode ? (
                    <span className="gz-location-chip">
                      <MapPin size={11} /> {locText || 'Location'}
                      {u.location?.pincode ? ` · ${u.location.pincode}` : ''}
                    </span>
                  ) : (
                    <span className="gz-location-chip muted">Community Member</span>
                  )}
                </div>

                <div className="gz-person-actions">
                  <Link to={`/user/${u._id}`} className="gz-btn-outline">
                    Profile
                  </Link>
                  <Link
                    to={`/messages?user=${u._id}&name=${encodeURIComponent(u.name)}&username=${encodeURIComponent(u.username || '')}`}
                    className="gz-btn-solid"
                  >
                    <MessageCircle size={14} /> Chat
                  </Link>
                  {currentUser?.role === 'admin' && u.role !== 'admin' && (
                    <button
                      type="button"
                      className={`gz-person-ban-btn ${u.status === 'banned' ? 'unban' : 'ban'}`}
                      disabled={banningId === u._id}
                      onClick={() => handleToggleBan(u._id)}
                    >
                      {u.status === 'banned' ? (
                        <>
                          <CheckCircle2 size={14} /> {banningId === u._id ? 'Updating...' : 'Unban User'}
                        </>
                      ) : (
                        <>
                          <Ban size={14} /> {banningId === u._id ? 'Banning...' : 'Ban from LocalConnect'}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default People;
