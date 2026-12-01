import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Heart,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  ShoppingBag,
  Store,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { deleteDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase/config.js';
import { logoutUser, resendVerificationEmail } from '../../firebase/auth.js';
import { uploadFileToStorage } from '../../firebase/storage.js';
import {
  applyForVendor,
  createSupportTicket,
  fetchCollection,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeCollection,
  updateOrderStatus,
  updateRentalBookingStatus,
  updateUserProfile,
  where,
} from '../../firebase/firestore.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardCard from '../../components/cards/DashboardCard.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Modal from '../../components/common/Modal.jsx';
import ImageWithFallback from '../../components/common/ImageWithFallback.jsx';
import { formatCurrency, formatDate } from '../../utils/formatters.js';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'orders', label: 'My Orders', icon: Package },
  { id: 'rentals', label: 'My Rentals', icon: Calendar },
  { id: 'cart', label: 'Cart', icon: ShoppingBag },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'reviews', label: 'My Reviews', icon: MessageSquare },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'support', label: 'Support', icon: HelpCircle },
  { id: 'vendor', label: 'Become a Vendor', icon: Store },
];

export default function StudentDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'overview');
  const [collapsed, setCollapsed] = useState(false);

  const { firebaseUser, profile, vendorProfile, notifications, refreshVendorProfile } = useAuth();
  const { items: cartItems, wishlist, subtotal, toggleWishlist, addToCart } = useCart();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [university, setUniversity] = useState('');
  const [studentId, setStudentId] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Support ticket state
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Vendor application state
  const [businessName, setBusinessName] = useState('');
  const [vendorDesc, setVendorDesc] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [vendorAddress, setVendorAddress] = useState('');
  const [vendorCategories, setVendorCategories] = useState('Stationery, Academic Essentials');
  const [applyingVendor, setApplyingVendor] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) setActiveTab(tabParam);
  }, [searchParams]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setUniversity(profile.university || '');
      setStudentId(profile.studentId || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!firebaseUser) return undefined;
    const uid = firebaseUser.uid;

    const unsubOrders = subscribeCollection('orders', [where('studentId', '==', uid)], (rows) => {
      setOrders(
        [...rows].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      );
    });
    const unsubBookings = subscribeCollection(
      'rentalBookings',
      [where('studentId', '==', uid)],
      (rows) => {
        setBookings(
          [...rows].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
        );
      }
    );
    const unsubReviews = subscribeCollection('reviews', [where('studentId', '==', uid)], setReviews);
    const unsubTickets = subscribeCollection(
      'supportTickets',
      [where('studentId', '==', uid)],
      setTickets
    );

    fetchCollection('products').then((list) => setRecommended((list || []).slice(0, 3))).catch(() => {});
    fetchCollection('promotions').then((list) => setPromotions((list || []).filter((p) => p.active))).catch(() => {});

    return () => {
      unsubOrders();
      unsubBookings();
      unsubReviews();
      unsubTickets();
    };
  }, [firebaseUser]);

  const stats = useMemo(() => {
    const pendingOrders = orders.filter((o) =>
      ['Pending', 'Accepted', 'Preparing', 'Ready', 'Out for Delivery'].includes(o.orderStatus)
    ).length;
    const completedOrders = orders.filter((o) => o.orderStatus === 'Completed').length;
    const activeRentals = bookings.filter((b) =>
      ['Pending', 'Approved', 'Ready for Pickup', 'Active', 'Overdue'].includes(b.status)
    ).length;
    return {
      totalOrders: orders.length,
      pendingOrders,
      completedOrders,
      activeRentals,
    };
  }, [orders, bookings]);

  const switchTab = (id) => {
    setActiveTab(id);
    setSearchParams({ tab: id });
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingProfile(true);
    try {
      let profileImage = profile?.profileImage || '';
      if (avatarFile) {
        const up = await uploadFileToStorage(avatarFile, `avatars/${firebaseUser.uid}`);
        profileImage = up.url || profileImage;
      }
      await updateUserProfile(firebaseUser.uid, {
        fullName,
        university,
        studentId,
        phone,
        profileImage,
      });
      setAvatarFile(null);
      addToast('Profile updated');
    } catch (err) {
      addToast(err.message || 'Could not save profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitTicket = async (e) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSubmittingTicket(true);
    try {
      await createSupportTicket({
        studentId: firebaseUser.uid,
        studentName: profile?.fullName || firebaseUser.displayName || 'Student',
        studentEmail: firebaseUser.email,
        subject: ticketSubject,
        description: ticketDesc,
      });
      setTicketSubject('');
      setTicketDesc('');
      addToast('Support ticket submitted');
    } catch (err) {
      addToast(err.message || 'Could not submit ticket', 'error');
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleVendorApply = async (e) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setApplyingVendor(true);
    try {
      await applyForVendor(firebaseUser.uid, {
        businessName,
        description: vendorDesc,
        contactEmail: firebaseUser.email,
        contactPhone: vendorPhone,
        address: vendorAddress,
        categories: vendorCategories.split(',').map((c) => c.trim()).filter(Boolean),
      });
      await refreshVendorProfile();
      addToast('Vendor application submitted for admin review');
    } catch (err) {
      addToast(err.message || 'Application failed', 'error');
    } finally {
      setApplyingVendor(false);
    }
  };

  return (
    <div className={`ck-dash-shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className="ck-dash-sidebar">
        <div className="ck-dash-sidebar-head">
          {!collapsed && <span className="ck-dash-role-title">Student Portal</span>}
          <button
            type="button"
            className="ck-btn ck-btn--ghost ck-btn--sm"
            aria-label="Toggle sidebar"
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`ck-dash-nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => switchTab(item.id)}
              title={item.label}
            >
              <Icon size={17} style={{ flexShrink: 0 }} />
              {!collapsed && <span>{item.label}</span>}
            </button>
          );
        })}

        <button
          type="button"
          className="ck-dash-nav-btn"
          style={{ marginTop: 'auto', color: 'var(--ck-danger)' }}
          onClick={async () => {
            await logoutUser();
            navigate('/');
          }}
        >
          <LogOut size={17} style={{ flexShrink: 0 }} />
          {!collapsed && <span>Logout</span>}
        </button>
      </aside>

      <main className="ck-dash-main">
        <div className="ck-dash-header">
          <div>
            <h1 style={{ fontSize: 24 }}>Welcome, {profile?.fullName || firebaseUser?.displayName || 'Student'}</h1>
            <p style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>
              {profile?.university || 'CampusKit Student'} · {firebaseUser?.email}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/buy" className="ck-btn ck-btn--outline ck-btn--sm">Browse Products</Link>
            <Link to="/rent" className="ck-btn ck-btn--primary ck-btn--sm">Rent Equipment</Link>
          </div>
        </div>

        {firebaseUser && !firebaseUser.emailVerified && (
          <div
            className="ck-panel"
            style={{
              backgroundColor: 'var(--ck-warning-bg)',
              borderColor: 'rgba(217,119,6,0.3)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
              padding: '14px 18px',
            }}
          >
            <span style={{ fontSize: 13.5, color: 'var(--ck-navy)' }}>
              Please verify your email address ({firebaseUser.email}) to unlock full account verification.
            </span>
            <button
              type="button"
              className="ck-btn ck-btn--outline ck-btn--sm"
              onClick={async () => {
                await resendVerificationEmail();
                addToast('Verification email resent');
              }}
            >
              Resend Verification
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <>
            <div className="ck-kpi-grid">
              <DashboardCard label="Total Orders" value={stats.totalOrders} subtext="All purchases & services" />
              <DashboardCard label="Active Rentals" value={stats.activeRentals} subtext="Reserved & checked out" />
              <DashboardCard label="Pending Orders" value={stats.pendingOrders} subtext="In preparation" accent="var(--ck-orange)" />
              <DashboardCard label="Completed Orders" value={stats.completedOrders} subtext="Fulfilled on campus" />
            </div>

            <div className="ck-grid-2">
              <div className="ck-panel">
                <div className="ck-panel-head">
                  <h2 style={{ fontSize: 18 }}>Recent Activity</h2>
                  <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={() => switchTab('orders')}>
                    View All
                  </button>
                </div>
                {orders.length === 0 && bookings.length === 0 ? (
                  <EmptyState title="No recent activity" description="Place your first order or rental booking to track progress here." />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {orders.slice(0, 3).map((o) => (
                      <div
                        key={o.orderId}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 0',
                          borderBottom: '1px solid var(--ck-border)',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>Order {o.orderId}</div>
                          <div style={{ fontSize: 12.5, color: 'var(--ck-text-secondary)' }}>
                            {o.items?.length || 1} item(s) · <span className="tabular-nums">{formatCurrency(o.total)}</span>
                          </div>
                        </div>
                        <StatusBadge status={o.orderStatus} />
                      </div>
                    ))}
                    {bookings.slice(0, 2).map((b) => (
                      <div
                        key={b.bookingId}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 0',
                          borderBottom: '1px solid var(--ck-border)',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>Rental: {b.rentalName}</div>
                          <div style={{ fontSize: 12.5, color: 'var(--ck-text-secondary)' }}>
                            {b.startDate} to {b.endDate}
                          </div>
                        </div>
                        <StatusBadge status={b.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="ck-panel">
                <div className="ck-panel-head">
                  <h2 style={{ fontSize: 18 }}>Available Student Offers</h2>
                </div>
                {promotions.length === 0 ? (
                  <p style={{ fontSize: 14, color: 'var(--ck-text-secondary)' }}>No active promo codes right now.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {promotions.map((p) => (
                      <div
                        key={p.promoId}
                        style={{
                          padding: 14,
                          borderRadius: 10,
                          backgroundColor: 'var(--ck-light-teal-soft)',
                          border: '1px solid var(--ck-light-teal)',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--ck-navy)' }}>
                          {p.title} — <span className="tabular-nums">{p.code}</span>
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--ck-text-secondary)', marginTop: 4 }}>
                          {p.description}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {recommended.length > 0 && (
              <div className="ck-panel">
                <div className="ck-panel-head">
                  <h2 style={{ fontSize: 18 }}>Recommended for Your Semester</h2>
                  <Link to="/buy" className="ck-btn ck-btn--outline ck-btn--sm">Browse All</Link>
                </div>
                <div className="ck-grid-3">
                  {recommended.map((prod) => (
                    <Link key={prod.productId} to={`/buy/${prod.productId}`} className="ck-card ck-card--interactive" style={{ padding: 14 }}>
                      <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{prod.name}</div>
                      <div className="ck-price">{formatCurrency(prod.price)}</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'profile' && (
          <div className="ck-panel" style={{ maxWidth: 640 }}>
            <h2 style={{ fontSize: 20, marginBottom: 18 }}>My Student Profile</h2>
            <form onSubmit={handleProfileSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 68, height: 68, borderRadius: '50%', overflow: 'hidden', border: '1px solid var(--ck-border)' }}>
                  <ImageWithFallback src={profile?.profileImage} alt={fullName} fallbackTitle="User" />
                </div>
                <label className="ck-btn ck-btn--outline ck-btn--sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} />
                  <span>{avatarFile ? avatarFile.name : 'Upload New Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <div className="ck-grid-2" style={{ gap: 12 }}>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="prof-name">Full Name</label>
                  <input id="prof-name" className="ck-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="prof-uni">University</label>
                  <input id="prof-uni" className="ck-input" value={university} onChange={(e) => setUniversity(e.target.value)} />
                </div>
              </div>

              <div className="ck-grid-2" style={{ gap: 12 }}>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="prof-sid">Student ID</label>
                  <input id="prof-sid" className="ck-input" value={studentId} onChange={(e) => setStudentId(e.target.value)} />
                </div>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="prof-phone">Phone Number</label>
                  <input id="prof-phone" className="ck-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>

              <button type="submit" className="ck-btn ck-btn--primary" style={{ alignSelf: 'flex-start' }} disabled={savingProfile}>
                {savingProfile ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </form>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="ck-panel">
            <div className="ck-panel-head">
              <h2 style={{ fontSize: 20 }}>My Orders ({orders.length})</h2>
            </div>
            {orders.length === 0 ? (
              <EmptyState
                title="No orders yet"
                description="Your product, bundle, food, and printing orders will appear here."
                action={<Link to="/buy" className="ck-btn ck-btn--primary">Start Shopping</Link>}
              />
            ) : (
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Date</th>
                      <th>Items</th>
                      <th>Payment</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => (
                      <tr key={order.orderId}>
                        <td className="tabular-nums" style={{ fontWeight: 600 }}>{order.orderId}</td>
                        <td>{formatDate(order.createdAt)}</td>
                        <td>{order.items?.length || 1} item(s)</td>
                        <td>{order.paymentMethod}</td>
                        <td className="tabular-nums" style={{ fontWeight: 700 }}>{formatCurrency(order.total)}</td>
                        <td><StatusBadge status={order.orderStatus} /></td>
                        <td style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="ck-btn ck-btn--outline ck-btn--sm" onClick={() => setSelectedOrder(order)}>
                            View Details
                          </button>
                          {order.orderStatus === 'Pending' && (
                            <button
                              type="button"
                              className="ck-btn ck-btn--ghost ck-btn--sm"
                              style={{ color: 'var(--ck-danger)' }}
                              onClick={() => updateOrderStatus(order, { orderStatus: 'Cancelled' })}
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'rentals' && (
          <div className="ck-panel">
            <div className="ck-panel-head">
              <h2 style={{ fontSize: 20 }}>My Rental Bookings ({bookings.length})</h2>
              <Link to="/rent" className="ck-btn ck-btn--primary ck-btn--sm">Rent Equipment</Link>
            </div>
            {bookings.length === 0 ? (
              <EmptyState
                title="No rental bookings yet"
                description="Book calculators, cameras, projectors, or lab gear for your upcoming exams."
                action={<Link to="/rent" className="ck-btn ck-btn--primary">Browse Rentals</Link>}
              />
            ) : (
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Booking ID</th>
                      <th>Rental Item</th>
                      <th>Rental Period</th>
                      <th>Return Date</th>
                      <th>Charges</th>
                      <th>Deposit</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.bookingId}>
                        <td className="tabular-nums" style={{ fontWeight: 600 }}>{b.bookingId}</td>
                        <td style={{ fontWeight: 600 }}>{b.rentalName}</td>
                        <td className="tabular-nums">{b.startDate} → {b.endDate} ({b.rentalDays}d)</td>
                        <td className="tabular-nums">{b.endDate}</td>
                        <td className="tabular-nums">{formatCurrency(b.rentalAmount)}</td>
                        <td className="tabular-nums">
                          {formatCurrency(b.depositAmount)} ({b.depositStatus})
                        </td>
                        <td><StatusBadge status={b.status} /></td>
                        <td>
                          {b.status === 'Pending' && (
                            <button
                              type="button"
                              className="ck-btn ck-btn--ghost ck-btn--sm"
                              style={{ color: 'var(--ck-danger)' }}
                              onClick={() => updateRentalBookingStatus(b, { status: 'Cancelled' })}
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'cart' && (
          <div className="ck-panel">
            <div className="ck-panel-head">
              <h2 style={{ fontSize: 20 }}>Shopping Cart ({cartItems.length} line items)</h2>
              {cartItems.length > 0 && (
                <Link to="/checkout" className="ck-btn ck-btn--primary">
                  Checkout ({formatCurrency(subtotal)})
                </Link>
              )}
            </div>
            {cartItems.length === 0 ? (
              <EmptyState
                title="Your cart is empty"
                description="Explore products, food, or study bundles to add items."
                action={<Link to="/buy" className="ck-btn ck-btn--primary">Browse Marketplace</Link>}
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {cartItems.map((it) => (
                  <div
                    key={`${it.type}_${it.id}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '12px 0',
                      borderBottom: '1px solid var(--ck-border)',
                    }}
                  >
                    <span><strong>{it.quantity} ×</strong> {it.name}</span>
                    <span className="tabular-nums" style={{ fontWeight: 700 }}>{formatCurrency(it.price * it.quantity)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'wishlist' && (
          <div className="ck-panel">
            <h2 style={{ fontSize: 20, marginBottom: 16 }}>Saved Wishlist ({wishlist.length})</h2>
            {wishlist.length === 0 ? (
              <EmptyState title="Wishlist is empty" description="Tap the heart icon on any product to save it for later." />
            ) : (
              <div className="ck-grid-3">
                {wishlist.map((w) => (
                  <div key={w.id} className="ck-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontWeight: 600 }}>{w.name}</div>
                    <div className="ck-price">{formatCurrency(w.price)}</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="ck-btn ck-btn--primary ck-btn--sm"
                        onClick={() => {
                          addToCart({ id: w.id, type: 'product', name: w.name, price: w.price, image: w.image });
                          addToast('Moved to cart');
                        }}
                      >
                        Add to Cart
                      </button>
                      <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={() => toggleWishlist(w)}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="ck-panel">
            <h2 style={{ fontSize: 20, marginBottom: 16 }}>My Submitted Reviews ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <EmptyState title="No reviews submitted" description="Leave reviews on products you've purchased from their product detail page." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {reviews.map((r) => (
                  <div key={r.reviewId} className="ck-card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>Rating: {r.rating}/5 · {r.targetId}</div>
                      <p style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>{r.comment}</p>
                    </div>
                    <button
                      type="button"
                      className="ck-btn ck-btn--ghost ck-btn--sm"
                      onClick={async () => {
                        await deleteDoc(doc(db, 'reviews', r.reviewId));
                        addToast('Review removed');
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="ck-panel">
            <div className="ck-panel-head">
              <h2 style={{ fontSize: 20 }}>Notifications ({notifications.length})</h2>
              <button
                type="button"
                className="ck-btn ck-btn--outline ck-btn--sm"
                onClick={() => markAllNotificationsRead(notifications)}
              >
                Mark All as Read
              </button>
            </div>
            {notifications.length === 0 ? (
              <EmptyState title="All caught up" description="Order updates, rental approvals, and return reminders will appear here." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {notifications.map((n) => (
                  <div
                    key={n.notificationId}
                    onClick={() => markNotificationRead(n.notificationId)}
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      border: '1px solid var(--ck-border)',
                      backgroundColor: n.read ? 'var(--ck-white)' : 'var(--ck-light-teal-soft)',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{n.title}</div>
                    <div style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)', marginTop: 3 }}>{n.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'support' && (
          <div className="ck-grid-2">
            <form className="ck-panel" onSubmit={handleSubmitTicket} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h2 style={{ fontSize: 20 }}>Contact CampusKit Support</h2>
              <div className="ck-field">
                <label className="ck-label" htmlFor="tk-sub">Subject</label>
                <input
                  id="tk-sub"
                  className="ck-input"
                  placeholder="Order issue, deposit inquiry, or delivery update"
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  required
                />
              </div>
              <div className="ck-field">
                <label className="ck-label" htmlFor="tk-desc">Description</label>
                <textarea
                  id="tk-desc"
                  className="ck-textarea"
                  placeholder="Include your order ID or booking reference..."
                  value={ticketDesc}
                  onChange={(e) => setTicketDesc(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="ck-btn ck-btn--primary" disabled={submittingTicket}>
                {submittingTicket ? 'Submitting...' : 'Submit Support Ticket'}
              </button>
            </form>

            <div className="ck-panel">
              <h2 style={{ fontSize: 20, marginBottom: 14 }}>My Support Tickets ({tickets.length})</h2>
              {tickets.length === 0 ? (
                <EmptyState title="No tickets yet" description="Any support requests you submit will appear here." />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {tickets.map((t) => (
                    <div key={t.ticketId} className="ck-card" style={{ padding: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <strong>{t.subject}</strong>
                        <StatusBadge status={t.status} />
                      </div>
                      <p style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>{t.description}</p>
                      {t.adminReply && (
                        <div style={{ marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: 'var(--ck-light-teal-soft)', fontSize: 13 }}>
                          <strong>Admin Reply: </strong>{t.adminReply}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'vendor' && (
          <div className="ck-panel" style={{ maxWidth: 660 }}>
            <h2 style={{ fontSize: 20, marginBottom: 10 }}>CampusKit Vendor Partner Application</h2>
            {vendorProfile ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <strong>Store Name: {vendorProfile.businessName}</strong>
                  <StatusBadge status={vendorProfile.approvalStatus} />
                </div>
                <p style={{ fontSize: 14, color: 'var(--ck-text-secondary)' }}>
                  {vendorProfile.approvalStatus === 'approved'
                    ? 'Your vendor store is approved! Access your full Vendor Dashboard to publish products, rentals, and manage orders.'
                    : vendorProfile.approvalStatus === 'pending'
                    ? 'Your vendor application is currently pending administrator review.'
                    : `Current store status: ${vendorProfile.approvalStatus}.`}
                </p>
                {vendorProfile.approvalStatus === 'approved' && (
                  <Link to="/dashboard/vendor" className="ck-btn ck-btn--primary" style={{ alignSelf: 'flex-start' }}>
                    Open Vendor Dashboard
                  </Link>
                )}
              </div>
            ) : (
              <form onSubmit={handleVendorApply} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <p style={{ fontSize: 14, color: 'var(--ck-text-secondary)' }}>
                  Apply to sell stationery, campus meals, or rent equipment on CampusKit. Admin approval is required before your store goes live.
                </p>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="va-name">Business / Store Name</label>
                  <input id="va-name" className="ck-input" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
                </div>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="va-desc">Store Description</label>
                  <textarea id="va-desc" className="ck-textarea" value={vendorDesc} onChange={(e) => setVendorDesc(e.target.value)} required />
                </div>
                <div className="ck-grid-2" style={{ gap: 12 }}>
                  <div className="ck-field">
                    <label className="ck-label" htmlFor="va-phone">Contact Phone</label>
                    <input id="va-phone" className="ck-input" value={vendorPhone} onChange={(e) => setVendorPhone(e.target.value)} required />
                  </div>
                  <div className="ck-field">
                    <label className="ck-label" htmlFor="va-addr">Campus Address / Booth</label>
                    <input id="va-addr" className="ck-input" value={vendorAddress} onChange={(e) => setVendorAddress(e.target.value)} required />
                  </div>
                </div>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="va-cats">Categories (comma-separated)</label>
                  <input id="va-cats" className="ck-input" value={vendorCategories} onChange={(e) => setVendorCategories(e.target.value)} />
                </div>
                <button type="submit" className="ck-btn ck-btn--primary" style={{ alignSelf: 'flex-start' }} disabled={applyingVendor}>
                  {applyingVendor ? 'Submitting Application...' : 'Submit Vendor Application'}
                </button>
              </form>
            )}
          </div>
        )}
      </main>

      <Modal open={Boolean(selectedOrder)} onClose={() => setSelectedOrder(null)} title={`Order ${selectedOrder?.orderId || ''}`}>
        {selectedOrder && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Placed {formatDate(selectedOrder.createdAt)}</span>
              <StatusBadge status={selectedOrder.orderStatus} />
            </div>
            <div className="ck-breakdown-box">
              {(selectedOrder.items || []).map((it, idx) => (
                <div key={idx} className="ck-breakdown-row">
                  <span>{it.quantity} × {it.name}</span>
                  <span className="tabular-nums">{formatCurrency(it.price * it.quantity)}</span>
                </div>
              ))}
              <div className="ck-breakdown-row ck-breakdown-row--total">
                <span>Total ({selectedOrder.paymentMethod})</span>
                <span className="tabular-nums">{formatCurrency(selectedOrder.total)}</span>
              </div>
            </div>
            {selectedOrder.deliveryInformation && (
              <div style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>
                <strong>Fulfillment:</strong> {selectedOrder.deliveryInformation.fulfillmentType} · {selectedOrder.deliveryInformation.address}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
