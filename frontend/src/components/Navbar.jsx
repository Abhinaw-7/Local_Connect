import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import {
  Home,
  ShoppingBag,
  MessageCircle,
  Bell,
  Users,
  Menu,
  X,
  Zap,
  Shield,
} from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';
import API from '../api';

const Navbar = () => {
  const { user } = useAuth();
  const { socket } = useCall();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);
  const [reportCount, setReportCount] = useState(0);

  const fetchReportCount = useCallback(async () => {
    if (user?.role !== 'admin') {
      setReportCount(0);
      return;
    }
    try {
      const { data } = await API.get('/admin/reports');
      if (Array.isArray(data)) {
        setReportCount(data.length);
      } else {
        setReportCount((data?.posts?.length || 0) + (data?.items?.length || 0));
      }
    } catch {
      // silent
    }
  }, [user]);

  const fetchUnreadMessages = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await API.get('/messages/conversations/all');
      const total = (data || []).reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
      setUnreadMsgCount(total);
    } catch {
      // silent
    }
  }, [user]);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await API.get('/notifications');
      const unread = (data || []).filter((n) => n.type !== 'message' && !n.read).length;
      setUnreadCount(unread);
    } catch {
      // silent
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchNotifications();
      fetchUnreadMessages();
      fetchReportCount();
    }
    const interval = setInterval(() => {
      if (user) {
        fetchNotifications();
        fetchUnreadMessages();
        fetchReportCount();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [user, fetchNotifications, fetchUnreadMessages, fetchReportCount]);

  useEffect(() => {
    const handleReadSync = () => fetchUnreadMessages();
    const handleNotifSync = () => {
      fetchNotifications();
      fetchReportCount();
    };
    window.addEventListener('localconnect:messages-read', handleReadSync);
    window.addEventListener('localconnect:notifications-updated', handleNotifSync);
    return () => {
      window.removeEventListener('localconnect:messages-read', handleReadSync);
      window.removeEventListener('localconnect:notifications-updated', handleNotifSync);
    };
  }, [fetchUnreadMessages, fetchNotifications, fetchReportCount]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleNewMessage = () => {
      fetchUnreadMessages();
    };
    socket.on('receive_message', handleNewMessage);
    return () => {
      socket.off('receive_message', handleNewMessage);
    };
  }, [socket, fetchUnreadMessages]);

  const navLinks = [
    { to: '/', icon: <Home size={20} />, label: 'Feed' },
    { to: '/people', icon: <Users size={20} />, label: 'People' },
    { to: '/marketplace', icon: <ShoppingBag size={20} />, label: 'Market' },
    {
      to: '/messages',
      icon: (
        <span className="nav-bell-wrap">
          <MessageCircle size={20} />
          {unreadMsgCount > 0 && <span className="nav-msg-dot" title={`${unreadMsgCount} unread`} />}
        </span>
      ),
      label: 'Messages',
    },
    {
      to: '/notifications',
      icon: (
        <span className="nav-bell-wrap">
          <Bell size={20} />
          {unreadCount > 0 && <span className="nav-badge">{unreadCount}</span>}
        </span>
      ),
      label: 'Alerts',
    },
    ...(user?.role === 'admin'
      ? [
          {
            to: '/admin',
            icon: (
              <span className="nav-bell-wrap">
                <Shield size={20} />
                {reportCount > 0 && <span className="nav-badge">{reportCount}</span>}
              </span>
            ),
            label: 'Admin',
          },
        ]
      : []),
    {
      to: '/profile',
      icon:
        user?.profilePhoto && user.profilePhoto !== 'no-photo.jpg' ? (
          <img src={user.profilePhoto} alt="" className="nav-avatar" />
        ) : (
          <div className="nav-avatar-placeholder">
            {user?.name?.charAt(0)?.toUpperCase()}
          </div>
        ),
      label: 'Profile',
    },
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-brand">
          <span className="brand-emblem">
            <Zap size={18} />
          </span>
          <span className="brand-wordmark">LocalConnect</span>
        </Link>

        <div className={`navbar-links ${mobileOpen ? 'open' : ''}`}>
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={`nav-link ${isActive(link.to) ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              {link.icon}
              <span className="nav-label">{link.label}</span>
            </Link>
          ))}
        </div>

        <button className="mobile-toggle" onClick={() => setMobileOpen(!mobileOpen)}>
          {mobileOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>
    </nav>
  );
};

export default Navbar;
