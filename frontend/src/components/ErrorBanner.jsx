import { AlertCircle, RotateCcw } from 'lucide-react';

const ErrorBanner = ({ message, onRetry, retrying = false, className = '' }) => {
  if (!message) return null;

  return (
    <div className={`gz-error-banner ${className}`} role="alert">
      <div className="gz-error-banner-copy">
        <AlertCircle size={18} />
        <span>{message}</span>
      </div>
      {typeof onRetry === 'function' && (
        <button
          type="button"
          className="btn btn-small btn-secondary"
          onClick={onRetry}
          disabled={retrying}
        >
          <RotateCcw size={14} /> {retrying ? 'Retrying...' : 'Retry'}
        </button>
      )}
    </div>
  );
};

export default ErrorBanner;
