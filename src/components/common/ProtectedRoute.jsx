import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { logoutUser } from '../../firebase/auth.js';

export default function ProtectedRoute({ children, requiredRole = null }) {
  const { authReady, firebaseUser, isAdmin, isApprovedVendor, isDisabled } = useAuth();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="ck-container" style={{ padding: '72px 24px' }}>
        <div className="ck-skeleton" style={{ height: 220, width: '100%' }} />
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  }

  if (isDisabled) {
    return (
      <div className="ck-container" style={{ padding: '72px 24px' }}>
        <div className="ck-empty" style={{ maxWidth: 520, margin: '0 auto' }}>
          <ShieldAlert size={36} color="#dc2626" />
          <h2>Account Disabled</h2>
          <p style={{ color: 'var(--ck-text-secondary)' }}>
            Your CampusKit account has been temporarily disabled by an administrator. Please contact support for assistance.
          </p>
          <button type="button" className="ck-btn ck-btn--outline" onClick={() => logoutUser()}>
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (requiredRole === 'admin' && !isAdmin) {
    return (
      <div className="ck-container" style={{ padding: '72px 24px' }}>
        <div className="ck-empty" style={{ maxWidth: 520, margin: '0 auto' }}>
          <ShieldAlert size={36} color="#d97706" />
          <h2>Admin Access Required</h2>
          <p style={{ color: 'var(--ck-text-secondary)' }}>
            This administration console is restricted to verified CampusKit administrators.
          </p>
          <a href="/" className="ck-btn ck-btn--primary">
            Back to CampusKit
          </a>
        </div>
      </div>
    );
  }

  if (requiredRole === 'vendor' && !isApprovedVendor && !isAdmin) {
    return <Navigate to="/dashboard/student" replace />;
  }

  return children;
}
