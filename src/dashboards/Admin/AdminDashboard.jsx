import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Database,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Package,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import { logoutUser } from '../../firebase/auth.js';
import {
  adminUpdateUserStatus,
  adminUpdateVendorApproval,
  removeAnnouncement,
  removeBundle,
  removeCategory,
  removeProduct,
  removePromotion,
  removeRental,
  removeService,
  saveAnnouncement,
  saveBundle,
  saveCategory,
  saveProduct,
  savePromotion,
  saveRental,
  saveService,
  subscribeCollection,
  updateOrderStatus,
  updateRentalBookingStatus,
  updateSupportTicket,
} from '../../firebase/firestore.js';
import { GENERATED_IMAGES, seedCampusKitCatalog } from '../../firebase/seedData.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardCard from '../../components/cards/DashboardCard.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Modal from '../../components/common/Modal.jsx';
import { formatCurrency, formatDate } from '../../utils/formatters.js';

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Students & Users', icon: Users },
  { id: 'vendors', label: 'Vendors', icon: Store },
  { id: 'products', label: 'Products & Categories', icon: Package },
  { id: 'rentals', label: 'Rentals & Bookings', icon: Calendar },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'bundles', label: 'Bundles', icon: Layers },
  { id: 'services', label: 'Services', icon: Wrench },
  { id: 'promotions', label: 'Promotions & Notices', icon: Megaphone },
  { id: 'support', label: 'Support Tickets', icon: HelpCircle },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const { firebaseUser } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [rentals, setRentals] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [services, setServices] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [tickets, setTickets] = useState([]);

  const [orderStatusFilter, setOrderStatusFilter] = useState('All');

  // Modals & forms
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    description: '',
    category: 'Stationery',
    price: 1500,
    discountPercent: 0,
    stock: 25,
    availability: true,
    imageUrl: GENERATED_IMAGES.stationery,
  });

  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState('product');

  const [rentModalOpen, setRentModalOpen] = useState(false);
  const [editingRent, setEditingRent] = useState(null);
  const [rentForm, setRentForm] = useState({
    name: '',
    description: '',
    category: 'Calculators',
    dailyPrice: 450,
    replacementValue: 18000,
    securityDeposit: 2500,
    condition: 'Excellent',
    pickupLocation: 'Engineering Annex Room 102',
    availability: true,
    imageUrl: GENERATED_IMAGES.rentalGear,
  });

  const [bundleModalOpen, setBundleModalOpen] = useState(false);
  const [editingBundle, setEditingBundle] = useState(null);
  const [bundleForm, setBundleForm] = useState({
    name: '',
    description: '',
    itemsText: 'Hardcover Notebook, Archival Pens, Flashcards',
    originalPrice: 4800,
    bundlePrice: 3400,
    image: GENERATED_IMAGES.bundle,
    active: true,
  });

  const [srvModalOpen, setSrvModalOpen] = useState(false);
  const [srvForm, setSrvForm] = useState({
    name: '',
    category: 'Food Ordering',
    description: '',
    price: 450,
    priceUnit: 'per item',
    image: GENERATED_IMAGES.food,
    availability: true,
  });

  const [promoForm, setPromoForm] = useState({
    code: '',
    title: '',
    description: '',
    discountPercent: 15,
    bannerText: '',
  });

  const [annForm, setAnnForm] = useState({
    title: '',
    message: '',
    audience: 'all',
  });

  const [ticketReplyMap, setTicketReplyMap] = useState({});

  useEffect(() => {
    const unsubs = [
      subscribeCollection('users', [], setUsers),
      subscribeCollection('vendors', [], setVendors),
      subscribeCollection('products', [], setProducts),
      subscribeCollection('categories', [], setCategories),
      subscribeCollection('rentals', [], setRentals),
      subscribeCollection('rentalBookings', [], (rows) =>
        setBookings([...rows].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
      ),
      subscribeCollection('orders', [], (rows) =>
        setOrders([...rows].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
      ),
      subscribeCollection('bundles', [], setBundles),
      subscribeCollection('services', [], setServices),
      subscribeCollection('promotions', [], setPromotions),
      subscribeCollection('announcements', [], setAnnouncements),
      subscribeCollection('supportTickets', [], setTickets),
    ];
    return () => unsubs.forEach((u) => u && u());
  }, []);

  const kpis = useMemo(() => {
    const students = users.filter((u) => u.role !== 'admin').length;
    const pendingVendors = vendors.filter((v) => v.approvalStatus === 'pending').length;
    const activeRentals = bookings.filter((b) =>
      ['Pending', 'Approved', 'Ready for Pickup', 'Active', 'Overdue'].includes(b.status)
    ).length;
    const totalSales = orders
      .filter((o) => o.orderStatus !== 'Cancelled')
      .reduce((s, o) => s + Number(o.total || 0), 0);
    const rentalSales = bookings
      .filter((b) => b.status !== 'Cancelled')
      .reduce((s, b) => s + Number(b.rentalAmount || 0), 0);

    const now = new Date();
    const monthlyRevenue = orders
      .filter((o) => {
        if (o.orderStatus === 'Cancelled') return false;
        const dt = o.createdAt?.toDate?.();
        if (!dt) return true;
        return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
      })
      .reduce((s, o) => s + Number(o.total || 0), 0);

    return {
      students,
      vendorsCount: vendors.length,
      productsCount: products.length,
      ordersCount: orders.length,
      activeRentals,
      pendingVendors,
      totalSales: totalSales + rentalSales,
      monthlyRevenue: monthlyRevenue + rentalSales,
    };
  }, [users, vendors, products, orders, bookings]);

  const chartBreakdown = useMemo(() => {
    const counts = {
      Product: orders.filter((o) => o.orderType === 'product').reduce((s, o) => s + Number(o.total || 0), 0),
      Food: orders.filter((o) => o.orderType === 'food').reduce((s, o) => s + Number(o.total || 0), 0),
      Printing: orders.filter((o) => o.orderType === 'printing').reduce((s, o) => s + Number(o.total || 0), 0),
      Bundles: orders.filter((o) => o.orderType === 'bundle').reduce((s, o) => s + Number(o.total || 0), 0),
      Rentals: bookings.filter((b) => b.status !== 'Cancelled').reduce((s, b) => s + Number(b.rentalAmount || 0), 0),
    };
    const maxVal = Math.max(10, ...Object.values(counts));
    return Object.entries(counts).map(([label, value]) => ({
      label,
      value,
      heightPct: Math.max(8, Math.round((value / maxVal) * 100)),
    }));
  }, [orders, bookings]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'All') return orders;
    return orders.filter((o) => o.orderStatus === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      await seedCampusKitCatalog(firebaseUser);
      addToast('CampusKit demo catalog populated in Firestore');
    } catch (err) {
      addToast(err.message || 'Could not seed catalog', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className={`ck-dash-shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className="ck-dash-sidebar">
        <div className="ck-dash-sidebar-head">
          {!collapsed && <span className="ck-dash-role-title">Admin Console</span>}
          <button
            type="button"
            className="ck-btn ck-btn--ghost ck-btn--sm"
            aria-label="Toggle admin sidebar"
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {ADMIN_TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`ck-dash-nav-btn ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => setActiveTab(t.id)}
              title={t.label}
            >
              <Icon size={17} style={{ flexShrink: 0 }} />
              {!collapsed && <span>{t.label}</span>}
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
            <h1 style={{ fontSize: 24 }}>CampusKit Administration</h1>
            <p style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>
              Platform control center · Real-time Firestore persistence &amp; RBAC security.
            </p>
          </div>
          <button
            type="button"
            className="ck-btn ck-btn--navy ck-btn--sm"
            onClick={handleSeedCatalog}
            disabled={seeding}
          >
            <Database size={15} />
            <span>{seeding ? 'Populating...' : 'Populate / Reset Demo Catalog'}</span>
          </button>
        </div>

        {/* OVERVIEW */}
        {activeTab === 'overview' && (
          <>
            <div className="ck-kpi-grid">
              <DashboardCard label="Total Students" value={kpis.students} subtext="Registered profiles" />
              <DashboardCard label="Total Vendors" value={kpis.vendorsCount} subtext={`${kpis.pendingVendors} pending approval`} accent="var(--ck-orange)" />
              <DashboardCard label="Total Products" value={kpis.productsCount} subtext={`${rentals.length} rentals · ${bundles.length} bundles`} />
              <DashboardCard label="Total Orders" value={kpis.ordersCount} subtext={`${kpis.activeRentals} active rentals`} />
            </div>

            <div className="ck-kpi-grid">
              <DashboardCard label="Pending Vendor Approvals" value={kpis.pendingVendors} accent="var(--ck-orange)" />
              <DashboardCard label="Active Rentals" value={kpis.activeRentals} />
              <DashboardCard label="Total Platform Sales" value={formatCurrency(kpis.totalSales)} />
              <DashboardCard label="Monthly Revenue" value={formatCurrency(kpis.monthlyRevenue)} />
            </div>

            <div className="ck-panel">
              <div className="ck-panel-head">
                <h2 style={{ fontSize: 18 }}>Revenue Breakdown by Channel</h2>
              </div>
              <div className="ck-chart-bars">
                {chartBreakdown.map((col) => (
                  <div key={col.label} className="ck-chart-col">
                    <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 700 }}>
                      {formatCurrency(col.value)}
                    </span>
                    <div
                      className="ck-chart-bar"
                      style={{ height: `${col.heightPct}%` }}
                      title={`${col.label}: ${formatCurrency(col.value)}`}
                    />
                    <span className="ck-chart-label">{col.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* USERS */}
        {activeTab === 'users' && (
          <div className="ck-panel">
            <h2 style={{ fontSize: 20, marginBottom: 16 }}>Student &amp; User Management ({users.length})</h2>
            <div className="ck-table-wrap">
              <table className="ck-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>University</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.uid}>
                      <td style={{ fontWeight: 600 }}>{u.fullName}</td>
                      <td>{u.email}</td>
                      <td>{u.university || '—'}</td>
                      <td style={{ textTransform: 'capitalize' }}>{u.role}</td>
                      <td><StatusBadge status={u.accountStatus} /></td>
                      <td>
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            className="ck-btn ck-btn--outline ck-btn--sm"
                            onClick={() =>
                              adminUpdateUserStatus(
                                u.uid,
                                u.accountStatus === 'active' ? 'disabled' : 'active'
                              )
                            }
                          >
                            {u.accountStatus === 'active' ? 'Disable' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VENDORS */}
        {activeTab === 'vendors' && (
          <div className="ck-panel">
            <h2 style={{ fontSize: 20, marginBottom: 16 }}>Vendor Applications &amp; Stores ({vendors.length})</h2>
            {vendors.length === 0 ? (
              <EmptyState title="No vendors registered" description="Vendor applications submitted by users appear here." />
            ) : (
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Store Name</th>
                      <th>Contact</th>
                      <th>Categories</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendors.map((v) => (
                      <tr key={v.vendorId}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{v.businessName}</div>
                          <div style={{ fontSize: 12, color: 'var(--ck-text-secondary)' }}>{v.address}</div>
                        </td>
                        <td>{v.contactEmail}</td>
                        <td>{(v.categories || []).join(', ')}</td>
                        <td><StatusBadge status={v.approvalStatus} /></td>
                        <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="ck-btn ck-btn--primary ck-btn--sm"
                            onClick={() => adminUpdateVendorApproval(v, 'approved')}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="ck-btn ck-btn--outline ck-btn--sm"
                            onClick={() => adminUpdateVendorApproval(v, 'rejected')}
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            className="ck-btn ck-btn--ghost ck-btn--sm"
                            style={{ color: 'var(--ck-danger)' }}
                            onClick={() => adminUpdateVendorApproval(v, 'suspended')}
                          >
                            Suspend
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* PRODUCTS & CATEGORIES */}
        {activeTab === 'products' && (
          <>
            <div className="ck-panel">
              <div className="ck-panel-head">
                <h2 style={{ fontSize: 20 }}>Product Inventory ({products.length})</h2>
                <button
                  type="button"
                  className="ck-btn ck-btn--primary ck-btn--sm"
                  onClick={() => {
                    setEditingProd(null);
                    setProdModalOpen(true);
                  }}
                >
                  <Plus size={15} />
                  <span>Add Product</span>
                </button>
              </div>
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.productId}>
                        <td style={{ fontWeight: 600 }}>{p.name}</td>
                        <td>{p.category}</td>
                        <td className="tabular-nums">{formatCurrency(p.price)}</td>
                        <td className="tabular-nums">{p.stock}</td>
                        <td style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="ck-btn ck-btn--outline ck-btn--sm"
                            onClick={() => {
                              setEditingProd(p);
                              setProdForm({
                                name: p.name,
                                description: p.description || '',
                                category: p.category,
                                price: p.price,
                                discountPercent: p.discountPercent || 0,
                                stock: p.stock,
                                availability: p.availability,
                                imageUrl: p.images?.[0] || GENERATED_IMAGES.stationery,
                              });
                              setProdModalOpen(true);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="ck-btn ck-btn--ghost ck-btn--sm"
                            style={{ color: 'var(--ck-danger)' }}
                            onClick={() => removeProduct(p.productId)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="ck-panel">
              <h2 style={{ fontSize: 18, marginBottom: 14 }}>Catalog Categories ({categories.length})</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveCategory({ name: catName, type: catType });
                  setCatName('');
                  addToast('Category added');
                }}
                style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}
              >
                <input
                  className="ck-input"
                  style={{ maxWidth: 260 }}
                  placeholder="New category name"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                />
                <select className="ck-select" style={{ width: 'auto' }} value={catType} onChange={(e) => setCatType(e.target.value)}>
                  <option value="product">Product Category</option>
                  <option value="rental">Rental Category</option>
                  <option value="service">Service Category</option>
                </select>
                <button type="submit" className="ck-btn ck-btn--primary ck-btn--sm">Add Category</button>
              </form>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {categories.map((c) => (
                  <div
                    key={c.categoryId}
                    style={{
                      padding: '6px 12px',
                      border: '1px solid var(--ck-border)',
                      borderRadius: 8,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 13,
                    }}
                  >
                    <span><strong>{c.name}</strong> ({c.type})</span>
                    <button
                      type="button"
                      onClick={() => removeCategory(c.categoryId)}
                      style={{ background: 'transparent', border: 'none', color: 'var(--ck-danger)', padding: 0 }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* RENTALS & BOOKINGS */}
        {activeTab === 'rentals' && (
          <>
            <div className="ck-panel">
              <div className="ck-panel-head">
                <h2 style={{ fontSize: 20 }}>Rental Inventory ({rentals.length})</h2>
                <button
                  type="button"
                  className="ck-btn ck-btn--navy ck-btn--sm"
                  onClick={() => {
                    setEditingRent(null);
                    setRentModalOpen(true);
                  }}
                >
                  <Plus size={15} />
                  <span>Add Rental Item</span>
                </button>
              </div>
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Category</th>
                      <th>Daily Rate</th>
                      <th>Deposit</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rentals.map((r) => (
                      <tr key={r.rentalId}>
                        <td style={{ fontWeight: 600 }}>{r.name}</td>
                        <td>{r.category}</td>
                        <td className="tabular-nums">{formatCurrency(r.dailyPrice)}</td>
                        <td className="tabular-nums">{formatCurrency(r.securityDeposit)}</td>
                        <td style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="ck-btn ck-btn--outline ck-btn--sm"
                            onClick={() => {
                              setEditingRent(r);
                              setRentForm({
                                name: r.name,
                                description: r.description || '',
                                category: r.category,
                                dailyPrice: r.dailyPrice,
                                replacementValue: r.replacementValue || 0,
                                securityDeposit: r.securityDeposit,
                                condition: r.condition || 'Excellent',
                                pickupLocation: r.pickupLocation || '',
                                availability: r.availability,
                                imageUrl: r.images?.[0] || GENERATED_IMAGES.rentalGear,
                              });
                              setRentModalOpen(true);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="ck-btn ck-btn--ghost ck-btn--sm"
                            style={{ color: 'var(--ck-danger)' }}
                            onClick={() => removeRental(r.rentalId)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="ck-panel">
              <h2 style={{ fontSize: 20, marginBottom: 14 }}>All Rental Bookings &amp; Deposits ({bookings.length})</h2>
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Student</th>
                      <th>Item</th>
                      <th>Dates</th>
                      <th>Deposit</th>
                      <th>Status</th>
                      <th>Admin Controls</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.bookingId}>
                        <td className="tabular-nums" style={{ fontWeight: 600 }}>{b.bookingId}</td>
                        <td>{b.studentName}</td>
                        <td>{b.rentalName}</td>
                        <td className="tabular-nums">{b.startDate} → {b.endDate}</td>
                        <td className="tabular-nums">{formatCurrency(b.depositAmount)} ({b.depositStatus})</td>
                        <td><StatusBadge status={b.status} /></td>
                        <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <select
                            className="ck-select"
                            style={{ width: 'auto', minHeight: 34, padding: '4px 8px' }}
                            value={b.status}
                            onChange={(e) =>
                              updateRentalBookingStatus(b, { status: e.target.value })
                            }
                          >
                            <option value="Pending">Pending</option>
                            <option value="Approved">Approved</option>
                            <option value="Ready for Pickup">Ready for Pickup</option>
                            <option value="Active">Active (Handover)</option>
                            <option value="Returned">Returned</option>
                            <option value="Completed">Completed</option>
                            <option value="Overdue">Overdue</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                          <select
                            className="ck-select"
                            style={{ width: 'auto', minHeight: 34, padding: '4px 8px' }}
                            value={b.depositStatus}
                            onChange={(e) =>
                              updateRentalBookingStatus(b, { depositStatus: e.target.value })
                            }
                          >
                            <option value="held">Deposit: Held</option>
                            <option value="refunded">Deposit: Refunded</option>
                            <option value="forfeited">Deposit: Forfeited</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* ORDERS */}
        {activeTab === 'orders' && (
          <div className="ck-panel">
            <div className="ck-panel-head">
              <h2 style={{ fontSize: 20 }}>Order Management ({filteredOrders.length})</h2>
              <select
                className="ck-select"
                style={{ width: 'auto' }}
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Accepted">Accepted</option>
                <option value="Preparing">Preparing</option>
                <option value="Ready">Ready</option>
                <option value="Out for Delivery">Out for Delivery</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div className="ck-table-wrap">
              <table className="ck-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Date</th>
                    <th>Student</th>
                    <th>Type</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Order Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((o) => (
                    <tr key={o.orderId}>
                      <td className="tabular-nums" style={{ fontWeight: 600 }}>{o.orderId}</td>
                      <td>{formatDate(o.createdAt)}</td>
                      <td>{o.deliveryInformation?.fullName || 'Student'}</td>
                      <td style={{ textTransform: 'capitalize' }}>{o.orderType}</td>
                      <td className="tabular-nums" style={{ fontWeight: 700 }}>{formatCurrency(o.total)}</td>
                      <td>
                        <select
                          className="ck-select"
                          style={{ width: 'auto', minHeight: 34, padding: '4px 8px' }}
                          value={o.paymentStatus}
                          onChange={(e) => updateOrderStatus(o, { paymentStatus: e.target.value })}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Paid">Paid</option>
                          <option value="Refunded">Refunded</option>
                        </select>
                      </td>
                      <td>
                        <select
                          className="ck-select"
                          style={{ width: 'auto', minHeight: 34, padding: '4px 8px' }}
                          value={o.orderStatus}
                          onChange={(e) => updateOrderStatus(o, { orderStatus: e.target.value })}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Accepted">Accepted</option>
                          <option value="Preparing">Preparing</option>
                          <option value="Ready">Ready</option>
                          <option value="Out for Delivery">Out for Delivery</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* BUNDLES */}
        {activeTab === 'bundles' && (
          <div className="ck-panel">
            <div className="ck-panel-head">
              <h2 style={{ fontSize: 20 }}>Academic Bundles ({bundles.length})</h2>
              <button
                type="button"
                className="ck-btn ck-btn--primary ck-btn--sm"
                onClick={() => {
                  setEditingBundle(null);
                  setBundleModalOpen(true);
                }}
              >
                <Plus size={15} />
                <span>Create Bundle</span>
              </button>
            </div>
            <div className="ck-table-wrap">
              <table className="ck-table">
                <thead>
                  <tr>
                    <th>Bundle</th>
                    <th>Original</th>
                    <th>Bundle Price</th>
                    <th>Active</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bundles.map((b) => (
                    <tr key={b.bundleId}>
                      <td style={{ fontWeight: 600 }}>{b.name}</td>
                      <td className="tabular-nums">{formatCurrency(b.originalPrice)}</td>
                      <td className="tabular-nums" style={{ fontWeight: 700 }}>{formatCurrency(b.bundlePrice)}</td>
                      <td>{b.active ? 'Active' : 'Inactive'}</td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="ck-btn ck-btn--outline ck-btn--sm"
                          onClick={() => {
                            setEditingBundle(b);
                            setBundleForm({
                              name: b.name,
                              description: b.description,
                              itemsText: (b.items || []).join(', '),
                              originalPrice: b.originalPrice,
                              bundlePrice: b.bundlePrice,
                              image: b.image || GENERATED_IMAGES.bundle,
                              active: b.active,
                            });
                            setBundleModalOpen(true);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="ck-btn ck-btn--ghost ck-btn--sm"
                          style={{ color: 'var(--ck-danger)' }}
                          onClick={() => removeBundle(b.bundleId)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SERVICES */}
        {activeTab === 'services' && (
          <div className="ck-panel">
            <div className="ck-panel-head">
              <h2 style={{ fontSize: 20 }}>Printing &amp; Food Services ({services.length})</h2>
              <button type="button" className="ck-btn ck-btn--primary ck-btn--sm" onClick={() => setSrvModalOpen(true)}>
                <Plus size={15} />
                <span>Add Service</span>
              </button>
            </div>
            <div className="ck-table-wrap">
              <table className="ck-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Available</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((s) => (
                    <tr key={s.serviceId}>
                      <td style={{ fontWeight: 600 }}>{s.name}</td>
                      <td>{s.category}</td>
                      <td className="tabular-nums">{formatCurrency(s.price)}</td>
                      <td>
                        <button
                          type="button"
                          className="ck-btn ck-btn--outline ck-btn--sm"
                          onClick={() => saveService({ ...s, availability: !s.availability }, s.serviceId)}
                        >
                          {s.availability ? 'Available' : 'Paused'}
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="ck-btn ck-btn--ghost ck-btn--sm"
                          style={{ color: 'var(--ck-danger)' }}
                          onClick={() => removeService(s.serviceId)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PROMOTIONS & ANNOUNCEMENTS */}
        {activeTab === 'promotions' && (
          <div className="ck-grid-2">
            <div className="ck-panel">
              <h2 style={{ fontSize: 19, marginBottom: 14 }}>Student Discount Codes</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await savePromotion({ ...promoForm, active: true });
                  setPromoForm({ code: '', title: '', description: '', discountPercent: 15, bannerText: '' });
                  addToast('Promotion created');
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}
              >
                <div className="ck-grid-2" style={{ gap: 10 }}>
                  <input className="ck-input" placeholder="Code (e.g. FINALS20)" value={promoForm.code} onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value })} required />
                  <input type="number" className="ck-input" min="1" max="90" value={promoForm.discountPercent} onChange={(e) => setPromoForm({ ...promoForm, discountPercent: Number(e.target.value) })} required />
                </div>
                <input className="ck-input" placeholder="Offer title" value={promoForm.title} onChange={(e) => setPromoForm({ ...promoForm, title: e.target.value })} required />
                <input className="ck-input" placeholder="Top banner text" value={promoForm.bannerText} onChange={(e) => setPromoForm({ ...promoForm, bannerText: e.target.value })} />
                <button type="submit" className="ck-btn ck-btn--primary ck-btn--sm">Publish Discount</button>
              </form>
              {promotions.map((p) => (
                <div key={p.promoId} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--ck-border)' }}>
                  <div>
                    <strong>{p.code}</strong> ({p.discountPercent}% off) — {p.title}
                  </div>
                  <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" style={{ color: 'var(--ck-danger)' }} onClick={() => removePromotion(p.promoId)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="ck-panel">
              <h2 style={{ fontSize: 19, marginBottom: 14 }}>Campus Announcements</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveAnnouncement(annForm);
                  setAnnForm({ title: '', message: '', audience: 'all' });
                  addToast('Announcement published');
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}
              >
                <input className="ck-input" placeholder="Announcement headline" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} required />
                <textarea className="ck-textarea" placeholder="Announcement message..." value={annForm.message} onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })} required />
                <button type="submit" className="ck-btn ck-btn--navy ck-btn--sm">Post Announcement</button>
              </form>
              {announcements.map((a) => (
                <div key={a.announcementId} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--ck-border)' }}>
                  <div>
                    <strong>{a.title}</strong>
                    <div style={{ fontSize: 13, color: 'var(--ck-text-secondary)' }}>{a.message}</div>
                  </div>
                  <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" style={{ color: 'var(--ck-danger)' }} onClick={() => removeAnnouncement(a.announcementId)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SUPPORT TICKETS */}
        {activeTab === 'support' && (
          <div className="ck-panel">
            <h2 style={{ fontSize: 20, marginBottom: 16 }}>Student Support &amp; Complaints ({tickets.length})</h2>
            {tickets.length === 0 ? (
              <EmptyState title="No support tickets" description="Student inquiries will appear here." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {tickets.map((t) => (
                  <div key={t.ticketId} className="ck-card" style={{ padding: 18 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <div>
                        <strong>{t.subject}</strong>
                        <div style={{ fontSize: 12.5, color: 'var(--ck-text-secondary)' }}>{t.studentName} ({t.studentEmail})</div>
                      </div>
                      <StatusBadge status={t.status} />
                    </div>
                    <p style={{ fontSize: 14, marginBottom: 12 }}>{t.description}</p>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <input
                        className="ck-input"
                        style={{ flex: 1, minWidth: 220 }}
                        placeholder="Write admin reply..."
                        value={ticketReplyMap[t.ticketId] ?? t.adminReply ?? ''}
                        onChange={(e) => setTicketReplyMap({ ...ticketReplyMap, [t.ticketId]: e.target.value })}
                      />
                      <select
                        className="ck-select"
                        style={{ width: 'auto' }}
                        value={t.status}
                        onChange={(e) =>
                          updateSupportTicket(t.ticketId, {
                            status: e.target.value,
                            adminReply: ticketReplyMap[t.ticketId] ?? t.adminReply ?? '',
                          })
                        }
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                      <button
                        type="button"
                        className="ck-btn ck-btn--primary ck-btn--sm"
                        onClick={async () => {
                          await updateSupportTicket(t.ticketId, {
                            status: 'Resolved',
                            adminReply: ticketReplyMap[t.ticketId] ?? t.adminReply ?? 'Resolved by CampusKit Support.',
                          });
                          addToast('Ticket updated');
                        }}
                      >
                        Send Reply &amp; Resolve
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* REPORTS */}
        {activeTab === 'reports' && (
          <div className="ck-panel">
            <h2 style={{ fontSize: 20, marginBottom: 16 }}>Financial &amp; Performance Reports</h2>
            <div className="ck-grid-3" style={{ marginBottom: 24 }}>
              <DashboardCard label="Gross Merchandise Sales" value={formatCurrency(kpis.totalSales)} />
              <DashboardCard label="Completed Orders" value={orders.filter((o) => o.orderStatus === 'Completed').length} />
              <DashboardCard
                label="Held Rental Deposits"
                value={formatCurrency(
                  bookings.filter((b) => b.depositStatus === 'held').reduce((s, b) => s + Number(b.depositAmount || 0), 0)
                )}
              />
            </div>

            <h3 style={{ fontSize: 17, marginBottom: 12 }}>Vendor Store Summary</h3>
            <div className="ck-table-wrap">
              <table className="ck-table">
                <thead>
                  <tr>
                    <th>Vendor Store</th>
                    <th>Status</th>
                    <th>Products</th>
                    <th>Rentals</th>
                    <th>Services</th>
                  </tr>
                </thead>
                <tbody>
                  {vendors.map((v) => (
                    <tr key={v.vendorId}>
                      <td style={{ fontWeight: 600 }}>{v.businessName}</td>
                      <td><StatusBadge status={v.approvalStatus} /></td>
                      <td className="tabular-nums">{products.filter((p) => p.vendorId === v.vendorId).length}</td>
                      <td className="tabular-nums">{rentals.filter((r) => r.vendorId === v.vendorId).length}</td>
                      <td className="tabular-nums">{services.filter((s) => s.vendorId === v.vendorId).length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      <Modal open={prodModalOpen} onClose={() => setProdModalOpen(false)} title={editingProd ? 'Edit Product' : 'Add Product'}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveProduct(
              {
                ...prodForm,
                images: [prodForm.imageUrl],
                vendorId: editingProd?.vendorId || 'vnd_campus_stationery',
                ownerUid: editingProd?.ownerUid || firebaseUser.uid,
                vendorName: editingProd?.vendorName || 'CampusKit Direct',
              },
              editingProd?.productId || null
            );
            setProdModalOpen(false);
            addToast('Product saved');
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <input className="ck-input" placeholder="Product name" value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} required />
          <textarea className="ck-textarea" placeholder="Description" value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} required />
          <div className="ck-grid-2" style={{ gap: 10 }}>
            <select className="ck-select" value={prodForm.category} onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}>
              <option value="Stationery">Stationery</option>
              <option value="Food and Snacks">Food and Snacks</option>
              <option value="Electronics">Electronics</option>
              <option value="Academic Essentials">Academic Essentials</option>
              <option value="Daily Essentials">Daily Essentials</option>
              <option value="Project Supplies">Project Supplies</option>
            </select>
            <input type="number" step="1" className="ck-input" placeholder="Price (PKR)" value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: Number(e.target.value) })} required />
          </div>
          <div className="ck-grid-2" style={{ gap: 10 }}>
            <input type="number" className="ck-input" placeholder="Stock" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: Number(e.target.value) })} required />
            <input type="number" className="ck-input" placeholder="Discount %" value={prodForm.discountPercent} onChange={(e) => setProdForm({ ...prodForm, discountPercent: Number(e.target.value) })} />
          </div>
          <input className="ck-input" placeholder="Image URL" value={prodForm.imageUrl} onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })} />
          <button type="submit" className="ck-btn ck-btn--primary">Save Product</button>
        </form>
      </Modal>

      <Modal open={rentModalOpen} onClose={() => setRentModalOpen(false)} title={editingRent ? 'Edit Rental Item' : 'Add Rental Item'}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveRental(
              {
                ...rentForm,
                images: [rentForm.imageUrl],
                vendorId: editingRent?.vendorId || 'vnd_gear_vault',
                ownerUid: editingRent?.ownerUid || firebaseUser.uid,
                vendorName: editingRent?.vendorName || 'Campus Gear Vault',
              },
              editingRent?.rentalId || null
            );
            setRentModalOpen(false);
            addToast('Rental saved');
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <input className="ck-input" placeholder="Rental item name" value={rentForm.name} onChange={(e) => setRentForm({ ...rentForm, name: e.target.value })} required />
          <textarea className="ck-textarea" placeholder="Description" value={rentForm.description} onChange={(e) => setRentForm({ ...rentForm, description: e.target.value })} required />
          <div className="ck-grid-2" style={{ gap: 10 }}>
            <select className="ck-select" value={rentForm.category} onChange={(e) => setRentForm({ ...rentForm, category: e.target.value })}>
              <option value="Calculators">Calculators</option>
              <option value="Cameras">Cameras</option>
              <option value="Projectors">Projectors</option>
              <option value="Laboratory Equipment">Laboratory Equipment</option>
              <option value="Project Equipment">Project Equipment</option>
              <option value="Formal Clothing">Formal Clothing</option>
              <option value="Presentation Equipment">Presentation Equipment</option>
            </select>
            <input type="number" step="1" className="ck-input" placeholder="Daily Price (PKR)" value={rentForm.dailyPrice} onChange={(e) => setRentForm({ ...rentForm, dailyPrice: Number(e.target.value) })} required />
          </div>
          <div className="ck-grid-2" style={{ gap: 10 }}>
            <input type="number" step="1" className="ck-input" placeholder="Security Deposit (PKR)" value={rentForm.securityDeposit} onChange={(e) => setRentForm({ ...rentForm, securityDeposit: Number(e.target.value) })} required />
            <input type="number" step="1" className="ck-input" placeholder="Replacement Value (PKR)" value={rentForm.replacementValue} onChange={(e) => setRentForm({ ...rentForm, replacementValue: Number(e.target.value) })} />
          </div>
          <button type="submit" className="ck-btn ck-btn--navy">Save Rental</button>
        </form>
      </Modal>

      <Modal open={bundleModalOpen} onClose={() => setBundleModalOpen(false)} title={editingBundle ? 'Edit Bundle' : 'Create Bundle'}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveBundle(
              {
                ...bundleForm,
                items: bundleForm.itemsText.split(',').map((s) => s.trim()).filter(Boolean),
              },
              editingBundle?.bundleId || null
            );
            setBundleModalOpen(false);
            addToast('Bundle saved');
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <input className="ck-input" placeholder="Bundle name" value={bundleForm.name} onChange={(e) => setBundleForm({ ...bundleForm, name: e.target.value })} required />
          <textarea className="ck-textarea" placeholder="Bundle description" value={bundleForm.description} onChange={(e) => setBundleForm({ ...bundleForm, description: e.target.value })} required />
          <input className="ck-input" placeholder="Included items (comma-separated)" value={bundleForm.itemsText} onChange={(e) => setBundleForm({ ...bundleForm, itemsText: e.target.value })} required />
          <div className="ck-grid-2" style={{ gap: 10 }}>
            <input type="number" step="1" className="ck-input" placeholder="Original Price (PKR)" value={bundleForm.originalPrice} onChange={(e) => setBundleForm({ ...bundleForm, originalPrice: Number(e.target.value) })} required />
            <input type="number" step="1" className="ck-input" placeholder="Bundle Price (PKR)" value={bundleForm.bundlePrice} onChange={(e) => setBundleForm({ ...bundleForm, bundlePrice: Number(e.target.value) })} required />
          </div>
          <button type="submit" className="ck-btn ck-btn--primary">Save Bundle</button>
        </form>
      </Modal>

      <Modal open={srvModalOpen} onClose={() => setSrvModalOpen(false)} title="Add Campus Service">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveService({
              ...srvForm,
              vendorId: 'vnd_commons_cafe',
              ownerUid: firebaseUser.uid,
              vendorName: 'Commons Kitchen & Print Lab',
            });
            setSrvModalOpen(false);
            addToast('Service added');
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <input className="ck-input" placeholder="Service / Menu item name" value={srvForm.name} onChange={(e) => setSrvForm({ ...srvForm, name: e.target.value })} required />
          <select className="ck-select" value={srvForm.category} onChange={(e) => setSrvForm({ ...srvForm, category: e.target.value })}>
            <option value="Food Ordering">Food Ordering</option>
            <option value="Printing">Printing</option>
            <option value="Photocopying">Photocopying</option>
            <option value="Binding">Binding</option>
            <option value="Academic Services">Academic Services</option>
          </select>
          <input type="number" step="1" className="ck-input" placeholder="Price (PKR)" value={srvForm.price} onChange={(e) => setSrvForm({ ...srvForm, price: Number(e.target.value) })} required />
          <textarea className="ck-textarea" placeholder="Description" value={srvForm.description} onChange={(e) => setSrvForm({ ...srvForm, description: e.target.value })} />
          <button type="submit" className="ck-btn ck-btn--primary">Save Service</button>
        </form>
      </Modal>
    </div>
  );
}
