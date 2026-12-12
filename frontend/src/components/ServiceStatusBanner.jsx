import { useState, useEffect } from 'react';
import { WifiOff, RotateCcw, X, Loader2 } from 'lucide-react';
import API from '../api';

const ServiceStatusBanner = () => {
  const [status, setStatus] = useState(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'ok'
  );
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const handleServiceStatus = (e) => {
      const next = e.detail?.status || 'ok';
      if (next === 'ok') {
        setStatus('ok');
        setMessage('');
      } else {
        setStatus(next);
        setMessage(e.detail?.message || 'Service temporarily unavailable. Please try again.');
      }
    };

    const handleOffline = () => {
      setStatus('offline');
      setMessage('You appear to be offline. Check your internet connection.');
    };

    const handleOnline = () => {
      setStatus('ok');
      setMessage('');
    };

    window.addEventListener('localconnect:service-status', handleServiceStatus);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('localconnect:service-status', handleServiceStatus);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (status === 'ok') return null;

  const handleManualRetry = async () => {
    setChecking(true);
    try {
      await API.get('/auth/check-username/health_ping');
      setStatus('ok');
      setMessage('');
      window.location.reload();
    } catch {
      setStatus('unavailable');
      setMessage('Service temporarily unavailable. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className={`gz-service-bar ${status}`} role="status">
      <div className="gz-service-copy">
        {status === 'waking' ? (
          <Loader2 size={16} className="animate-spin" />
        ) : (
          <WifiOff size={16} />
        )}
        <span>{message || 'Service temporarily unavailable. Please try again.'}</span>
      </div>
      <div className="gz-service-actions">
        {status !== 'waking' && (
          <button
            type="button"
            className="btn btn-small btn-secondary"
            onClick={handleManualRetry}
            disabled={checking}
          >
            <RotateCcw size={13} /> {checking ? 'Checking...' : 'Retry'}
          </button>
        )}
        <button
          type="button"
          className="gz-warn-close"
          onClick={() => setStatus('ok')}
          title="Dismiss"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
};

export default ServiceStatusBanner;
