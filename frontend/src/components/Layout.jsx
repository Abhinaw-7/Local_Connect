import { useState, useEffect } from 'react';
import { Outlet, useLocation, Link } from 'react-router-dom';
import { AlertTriangle, X } from 'lucide-react';
import Navbar from './Navbar';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';

const getDismissKey = (userId) => `lc_dismissed_warning_${userId}`;

const Layout = () => {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { adminWarning, clearAdminWarning } = useCall();
  const isMessagesPage = pathname === '/messages';
  const [dismissedAt, setDismissedAt] = useState('');

  useEffect(() => {
    if (!user?._id) {
      setDismissedAt('');
      return;
    }
    setDismissedAt(localStorage.getItem(getDismissKey(user._id)) || '');
  }, [user?._id]);

  const storedWarning =
    user?.lastWarning?.message &&
    user?.lastWarning?.createdAt &&
    String(user.lastWarning.createdAt) !== dismissedAt
      ? user.lastWarning
      : null;

  const activeWarning = adminWarning || storedWarning;

  const handleDismissWarning = () => {
    const stamp = activeWarning?.createdAt ? String(activeWarning.createdAt) : '';
    if (user?._id && stamp) {
      localStorage.setItem(getDismissKey(user._id), stamp);
      setDismissedAt(stamp);
    }
    clearAdminWarning();
  };

  return (
    <div className="app-layout">
      <Navbar />
      {activeWarning?.message && (
        <div className="gz-global-warning-bar" role="alert">
          <div className="gz-warn-main">
            <span className="gz-warn-icon">
              <AlertTriangle size={18} />
            </span>
            <div className="gz-warn-text">
              <strong>
                Moderation Warning
                {typeof (adminWarning?.warningsCount ?? user?.warningsCount) === 'number' &&
                (adminWarning?.warningsCount ?? user?.warningsCount) > 0
                  ? ` (#${adminWarning?.warningsCount ?? user?.warningsCount})`
                  : ''}
              </strong>
              <span>{activeWarning.message}</span>
            </div>
          </div>
          <div className="gz-warn-actions">
            <Link
              to="/notifications"
              className="btn btn-small btn-secondary"
              onClick={handleDismissWarning}
            >
              View Alerts
            </Link>
            <button
              type="button"
              className="gz-warn-close"
              onClick={handleDismissWarning}
              title="Dismiss warning"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
      <main className={`main-content ${isMessagesPage ? 'main-content-full' : ''}`}>
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
