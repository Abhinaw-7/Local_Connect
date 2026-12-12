import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogIn, Mail, Lock, Zap, Sparkles, Radio, ShieldCheck } from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const notice = sessionStorage.getItem('lc_ban_notice');
    if (notice) {
      setError(notice);
      sessionStorage.removeItem('lc_ban_notice');
    }
  }, []);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname
    ? `${location.state.from.pathname}${location.state.from.search || ''}`
    : '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate(fromPath, { replace: true });
    } catch (err) {
      setError(err.friendlyMessage || err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page gz-auth-page">
      <div className="gz-auth-shell">
        <div className="gz-auth-showcase">
          <div className="gz-auth-badge">
            <Zap size={14} /> LOCALCONNECT
          </div>
          <h2>Your block, live &amp; unfiltered.</h2>
          <p>
            Drop updates, link up with neighbors, thrift local finds, and hop on voice or video calls in real time.
          </p>
          <div className="gz-auth-stickers">
            <span><Sparkles size={13} /> Hyperlocal Feed</span>
            <span><Radio size={13} /> Live Calls &amp; DMs</span>
            <span><ShieldCheck size={13} /> Neighborhood Verified</span>
          </div>
        </div>

        <div className="auth-card gz-auth-card">
          <div className="auth-header">
            <div className="auth-logo gz-auth-logo">
              <Zap size={26} />
            </div>
            <h1>Back on the block</h1>
            <p>Sign in to catch up with your neighborhood</p>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="input-group">
              <Mail size={18} className="input-icon" />
              <input
                id="login-email"
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="input-group">
              <Lock size={18} className="input-icon" />
              <input
                id="login-password"
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary btn-full gz-cta-btn" disabled={loading}>
              {loading ? <span className="spinner-small"></span> : <><LogIn size={18} /> Sign In</>}
            </button>
          </form>

          <p className="auth-footer">
            New around here? <Link to="/register">Claim your handle</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
