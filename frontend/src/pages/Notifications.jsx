import { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  CheckCheck,
  Heart,
  MessageCircle,
  AlertCircle,
  AlertTriangle,
  Flag,
  Send,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import API from '../api';
import ErrorBanner from '../components/ErrorBanner';

const iconMap = {
  like: <Heart size={16} className="notif-icon-like" />,
  comment: <MessageCircle size={16} className="notif-icon-comment" />,
  message: <Send size={16} className="notif-icon-message" />,
  warning: <AlertTriangle size={16} className="notif-icon-warning" />,
  report: <Flag size={16} className="notif-icon-report" />,
  default: <AlertCircle size={16} />,
};

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const fetchNotifications = useCallback(async () => {
    setFetchError('');
    try {
      const { data } = await API.get('/notifications');
      setNotifications((data || []).filter((n) => n.type !== 'message'));
    } catch (err) {
      console.error(err);
      setFetchError(err.friendlyMessage || 'Could not load alerts. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const handleSync = () => fetchNotifications();
    window.addEventListener('localconnect:notifications-updated', handleSync);
    return () => window.removeEventListener('localconnect:notifications-updated', handleSync);
  }, [fetchNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await API.put('/notifications/read');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      window.dispatchEvent(new Event('localconnect:notifications-updated'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleNotificationClick = async (notif) => {
    if (notif.read) return;
    try {
      await API.put(`/notifications/${notif._id}/read`);
      setNotifications((prev) =>
        prev.map((n) => {
          if (notif.type === 'message' && n.sender?._id === notif.sender?._id && n.type === 'message') {
            return { ...n, read: true };
          }
          if (n._id === notif._id) {
            return { ...n, read: true };
          }
          return n;
        })
      );
      window.dispatchEvent(new Event('localconnect:notifications-updated'));
    } catch (err) {
      console.error(err);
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

  const unreadCount = notifications.filter((n) => !n.read).length;

  const getNotifLink = (notif) => {
    if (notif.type === 'message') {
      const name = notif.sender?.name || '';
      const username = notif.sender?.username || '';
      return `/messages?user=${notif.sender?._id}&name=${encodeURIComponent(name)}&username=${encodeURIComponent(username)}`;
    }
    if (notif.type === 'like' || notif.type === 'comment') return '/';
    return '#';
  };

  return (
    <div className="notifications-page gz-page-wrap">
      <div className="gz-page-hero">
        <div className="gz-hero-text">
          <span className="gz-kicker-chip">
            <Bell size={13} /> ACTIVITY
          </span>
          <h2>Live Alerts</h2>
          <p className="gz-hero-sub">Likes, replies, and DMs from your block</p>
        </div>

        {unreadCount > 0 && (
          <button className="btn btn-primary gz-cta-btn" onClick={handleMarkAllRead}>
            <CheckCheck size={16} /> Mark all read ({unreadCount})
          </button>
        )}
      </div>

      {loading ? (
        <div className="page-loader">
          <div className="spinner"></div>
        </div>
      ) : fetchError ? (
        <ErrorBanner message={fetchError} onRetry={fetchNotifications} />
      ) : notifications.length === 0 ? (
        <div className="gz-empty-drops">
          <Sparkles size={38} strokeWidth={1.3} />
          <h3>All caught up</h3>
          <p>Zero unread alerts — go drop something on the feed.</p>
        </div>
      ) : (
        <div className="notif-list gz-notif-list">
          {notifications.map((notif) => (
            <Link
              key={notif._id}
              to={getNotifLink(notif)}
              className={`notif-item gz-notif-card ${
                notif.type === 'warning' || notif.type === 'report' ? 'warning-card' : ''
              } ${!notif.read ? 'unread' : ''}`}
              style={{ textDecoration: 'none', color: 'inherit' }}
              onClick={() => handleNotificationClick(notif)}
            >
              <div className={`notif-icon-wrap gz-notif-badge ${notif.type}`}>
                {iconMap[notif.type] || iconMap.default}
              </div>
              <div className="notif-content">
                {notif.type === 'warning' ? (
                  <p>
                    <strong>Admin Warning:</strong>{' '}
                    {notif.message || 'Your post was removed for violating community guidelines.'}
                  </p>
                ) : notif.type === 'report' ? (
                  <p>
                    <strong>Report Alert:</strong>{' '}
                    {notif.message || 'Your post has been reported for moderation review.'}
                  </p>
                ) : (
                  <p>
                    <strong>
                      {notif.sender?.username ? `@${notif.sender.username}` : notif.sender?.name || 'Someone'}
                    </strong>
                    {notif.type === 'like'
                      ? ' hyped your drop'
                      : notif.type === 'comment'
                      ? ' replied to your drop'
                      : notif.type === 'message'
                      ? ' slid into your DMs'
                      : ` sent you a ${notif.type}`}
                  </p>
                )}
                <span className="notif-time">{timeAgo(notif.createdAt)}</span>
              </div>
              {!notif.read && <div className="unread-dot gz-unread-glow"></div>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default Notifications;
