import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Compass, ArrowLeft, Home, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NotFound = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="gz-status-screen">
      <div className="gz-status-card">
        <span className="gz-kicker-chip">ERROR 404</span>
        <div className="gz-status-icon">
          <Compass size={32} />
        </div>
        <h1>Page not found on this block</h1>
        <p>
          The page <code className="gz-inline-path">{location.pathname}</code> does not exist or may
          have been moved.
        </p>
        <div className="gz-status-actions">
          <button type="button" className="gz-btn-outline" onClick={() => navigate(-1)}>
            <ArrowLeft size={16} /> Go Back
          </button>
          {user ? (
            <Link to="/" className="btn btn-primary gz-cta-btn">
              <Home size={16} /> Back to Feed
            </Link>
          ) : (
            <Link to="/login" className="btn btn-primary gz-cta-btn">
              <LogIn size={16} /> Sign In
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default NotFound;
