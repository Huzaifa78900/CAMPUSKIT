import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  Store,
  Shield,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { logoutUser } from '../../firebase/auth.js';
import { markAllNotificationsRead, markNotificationRead } from '../../firebase/firestore.js';
import Modal from '../common/Modal.jsx';

export default function Navbar({ promoBanner = null }) {
  const { firebaseUser, profile, isAdmin, isApprovedVendor, notifications, unreadCount } = useAuth();
  const { itemCount, setCartOpen } = useCart();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [promoDismissed, setPromoDismissed] = useState(false);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchText.trim();
    setSearchOpen(false);
    navigate(q ? `/buy?q=${encodeURIComponent(q)}` : '/buy');
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await logoutUser();
    navigate('/');
  };

  return (
    <>
      {promoBanner && !promoDismissed && (
        <div className="ck-promo-strip">
          <span>
            {promoBanner.bannerText || promoBanner.title}{' '}
            <span className="ck-promo-strip-code">{promoBanner.code}</span>
          </span>
          <button
            type="button"
            className="ck-promo-strip-close"
            aria-label="Dismiss offer banner"
            onClick={() => setPromoDismissed(true)}
          >
            <X size={14} />
          </button>
        </div>
      )}

      <header className="ck-navbar-wrap">
        <div className="ck-container ck-navbar">
          {/* Zone 1: Brand Wordmark */}
          <Link to="/" className="ck-brand">
            <span className="ck-brand-mark" aria-hidden="true">
              <GraduationCap size={18} />
            </span>
            <span>CampusKit</span>
          </Link>

          {/* Zone 2: Single-line Primary Nav Links */}
          <nav aria-label="Main navigation">
            <ul className="ck-nav-links">
              <li>
                <NavLink to="/" end className={({ isActive }) => `ck-nav-link ${isActive ? 'active' : ''}`}>
                  Home
                </NavLink>
              </li>
              <li>
                <NavLink to="/buy" className={({ isActive }) => `ck-nav-link ${isActive ? 'active' : ''}`}>
                  Buy
                </NavLink>
              </li>
              <li>
                <NavLink to="/rent" className={({ isActive }) => `ck-nav-link ${isActive ? 'active' : ''}`}>
                  Rent
                </NavLink>
              </li>
              <li>
                <NavLink to="/services" className={({ isActive }) => `ck-nav-link ${isActive ? 'active' : ''}`}>
                  Services
                </NavLink>
              </li>
              <li>
                <NavLink to="/bundles" className={({ isActive }) => `ck-nav-link ${isActive ? 'active' : ''}`}>
                  Bundles
                </NavLink>
              </li>
              <li>
                <NavLink to="/about" className={({ isActive }) => `ck-nav-link ${isActive ? 'active' : ''}`}>
                  About
                </NavLink>
              </li>
            </ul>
          </nav>

          {/* Zone 3: Actions */}
          <div className="ck-nav-actions">
            <button
              type="button"
              className="ck-icon-btn"
              aria-label="Search CampusKit"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={18} />
            </button>

            <button
              type="button"
              className="ck-icon-btn"
              aria-label={`Open shopping cart with ${itemCount} items`}
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag size={18} />
              {itemCount > 0 && <span className="ck-icon-count">{itemCount}</span>}
            </button>

            {firebaseUser ? (
              <>
                <div className="ck-dropdown-wrap">
                  <button
                    type="button"
                    className="ck-icon-btn"
                    aria-label={`Notifications (${unreadCount} unread)`}
                    onClick={() => {
                      setNotifOpen((v) => !v);
                      setMenuOpen(false);
                    }}
                  >
                    <Bell size={18} />
                    {unreadCount > 0 && <span className="ck-icon-count">{unreadCount}</span>}
                  </button>

                  {notifOpen && (
                    <div className="ck-dropdown-menu">
                      <div
                        style={{
                          padding: '12px 14px',
                          borderBottom: '1px solid var(--ck-border)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <strong style={{ fontSize: 13.5 }}>Notifications</strong>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => markAllNotificationsRead(notifications)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--ck-teal)',
                              fontSize: 12,
                              fontWeight: 600,
                            }}
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                        {notifications.length === 0 ? (
                          <div style={{ padding: 18, fontSize: 13, color: 'var(--ck-text-secondary)', textAlign: 'center' }}>
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.slice(0, 8).map((n) => (
                            <button
                              key={n.notificationId || n.id}
                              type="button"
                              onClick={() => {
                                markNotificationRead(n.notificationId || n.id);
                                setNotifOpen(false);
                                if (n.link) navigate(n.link);
                              }}
                              style={{
                                width: '100%',
                                textAlign: 'left',
                                padding: '11px 14px',
                                border: 'none',
                                borderBottom: '1px solid var(--ck-border)',
                                backgroundColor: n.read ? 'var(--ck-white)' : 'var(--ck-light-teal-soft)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 3,
                              }}
                            >
                              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ck-navy)' }}>{n.title}</span>
                              <span style={{ fontSize: 12, color: 'var(--ck-text-secondary)' }}>{n.message}</span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="ck-dropdown-wrap">
                  <button
                    type="button"
                    className="ck-btn ck-btn--outline ck-btn--sm"
                    onClick={() => {
                      setMenuOpen((v) => !v);
                      setNotifOpen(false);
                    }}
                  >
                    <User size={15} />
                    <span
                      className="ck-account-name-label"
                      style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}
                    >
                      {profile?.fullName?.split(' ')[0] || 'Account'}
                    </span>
                    <ChevronDown size={14} />
                  </button>

                  {menuOpen && (
                    <div className="ck-dropdown-menu" style={{ width: 230 }}>
                      <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--ck-border)' }}>
                        <div style={{ fontWeight: 700, fontSize: 13.5 }}>{profile?.fullName || 'Student'}</div>
                        <div style={{ fontSize: 12, color: 'var(--ck-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {firebaseUser.email}
                        </div>
                      </div>
                      <div style={{ padding: 6, display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Link
                          to="/dashboard/student"
                          className="ck-dash-nav-btn"
                          onClick={() => setMenuOpen(false)}
                        >
                          <LayoutDashboard size={15} />
                          <span>Student Dashboard</span>
                        </Link>
                        {(isApprovedVendor || isAdmin) && (
                          <Link
                            to="/dashboard/vendor"
                            className="ck-dash-nav-btn"
                            onClick={() => setMenuOpen(false)}
                          >
                            <Store size={15} />
                            <span>Vendor Dashboard</span>
                          </Link>
                        )}
                        {isAdmin && (
                          <Link
                            to="/dashboard/admin"
                            className="ck-dash-nav-btn"
                            onClick={() => setMenuOpen(false)}
                          >
                            <Shield size={15} />
                            <span>Admin Console</span>
                          </Link>
                        )}
                        <button
                          type="button"
                          className="ck-dash-nav-btn"
                          style={{ color: 'var(--ck-danger)' }}
                          onClick={handleLogout}
                        >
                          <LogOut size={15} />
                          <span>Logout</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <Link to="/auth" className="ck-btn ck-btn--primary ck-btn--sm ck-nav-login-btn">
                Login / Signup
              </Link>
            )}

            <button
              type="button"
              className="ck-icon-btn ck-mobile-toggle"
              aria-label="Toggle mobile menu"
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <div className={`ck-mobile-drawer ${mobileOpen ? 'open' : ''}`}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <NavLink to="/" end className={({ isActive }) => `ck-mobile-drawer-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>Home</NavLink>
            <NavLink to="/buy" className={({ isActive }) => `ck-mobile-drawer-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>Buy Products</NavLink>
            <NavLink to="/rent" className={({ isActive }) => `ck-mobile-drawer-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>Rent Equipment</NavLink>
            <NavLink to="/services" className={({ isActive }) => `ck-mobile-drawer-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>Campus Services</NavLink>
            <NavLink to="/bundles" className={({ isActive }) => `ck-mobile-drawer-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>Student Bundles</NavLink>
            <NavLink to="/about" className={({ isActive }) => `ck-mobile-drawer-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>About CampusKit</NavLink>
            {firebaseUser ? (
              <div style={{ borderTop: '1px solid var(--ck-border)', marginTop: 6, paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <NavLink to="/dashboard/student" className={({ isActive }) => `ck-mobile-drawer-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>Student Dashboard</NavLink>
                {(isApprovedVendor || isAdmin) && (
                  <NavLink to="/dashboard/vendor" className={({ isActive }) => `ck-mobile-drawer-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>Vendor Dashboard</NavLink>
                )}
                {isAdmin && (
                  <NavLink to="/dashboard/admin" className={({ isActive }) => `ck-mobile-drawer-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>Admin Dashboard</NavLink>
                )}
                <button
                  type="button"
                  className="ck-mobile-drawer-link"
                  style={{ border: 'none', background: 'transparent', color: 'var(--ck-danger)', textAlign: 'left', width: '100%' }}
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </div>
            ) : (
              <div style={{ borderTop: '1px solid var(--ck-border)', marginTop: 6, paddingTop: 10 }}>
                <Link to="/auth" className="ck-btn ck-btn--primary ck-btn--full" onClick={() => setMobileOpen(false)}>
                  Login / Create Account
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Search CampusKit Catalog">
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 10 }}>
          <input
            type="search"
            className="ck-input"
            placeholder="Search calculators, notebooks, lab coats, USB-C docks..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            autoFocus
          />
          <button type="submit" className="ck-btn ck-btn--primary">
            Search
          </button>
        </form>
        <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ck-btn ck-btn--outline ck-btn--sm"
            onClick={() => {
              setSearchOpen(false);
              navigate('/rent');
            }}
          >
            Browse Rentals
          </button>
          <button
            type="button"
            className="ck-btn ck-btn--outline ck-btn--sm"
            onClick={() => {
              setSearchOpen(false);
              navigate('/services');
            }}
          >
            Printing & Food
          </button>
          <button
            type="button"
            className="ck-btn ck-btn--outline ck-btn--sm"
            onClick={() => {
              setSearchOpen(false);
              navigate('/bundles');
            }}
          >
            Exam Survival Kits
          </button>
        </div>
      </Modal>
    </>
  );
}
