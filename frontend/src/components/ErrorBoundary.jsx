import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('UI ErrorBoundary caught an error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="gz-status-screen">
          <div className="gz-status-card">
            <div className="gz-status-icon danger">
              <AlertTriangle size={30} />
            </div>
            <h2>Something went wrong</h2>
            <p>
              We hit an unexpected rendering issue on this view. Your data is safe — try reloading
              this section or returning home.
            </p>
            <div className="gz-status-actions">
              <button type="button" className="btn btn-primary gz-cta-btn" onClick={this.handleRetry}>
                <RotateCcw size={16} /> Try Again
              </button>
              <a href="/" className="gz-btn-outline">
                <Home size={16} /> Back to Feed
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
