import { Component } from 'react';
import { AlertTriangle } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error, info) {
    console.error('CampusKit ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMsg = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendlyMsg = `Database permission or network notice (${parsed.operationType} on ${parsed.path}): ${parsed.error}`;
        }
      } catch {
        // Not JSON
      }

      return (
        <div className="ck-container" style={{ paddingTop: 72, paddingBottom: 72 }}>
          <div className="ck-empty" style={{ maxWidth: 560, margin: '0 auto' }}>
            <AlertTriangle size={36} color="#dc2626" />
            <h2>Something went wrong</h2>
            <p style={{ color: 'var(--ck-text-secondary)', fontSize: 14 }}>{friendlyMsg}</p>
            <button
              type="button"
              className="ck-btn ck-btn--primary"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.href = '/';
              }}
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
