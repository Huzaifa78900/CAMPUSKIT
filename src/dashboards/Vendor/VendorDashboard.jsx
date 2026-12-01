import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { logoutUser } from '../../firebase/auth.js';
import { uploadFileToStorage } from '../../firebase/storage.js';
import {
  removeProduct,
  removeRental,
  removeService,
  saveProduct,
  saveRental,
  saveService,
  subscribeCollection,
  updateOrderStatus,
  updateRentalBookingStatus,
  updateVendorProfile,
  where,
} from '../../firebase/firestore.js';
import { GENERATED_IMAGES } from '../../firebase/seedData.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import DashboardCard from '../../components/cards/DashboardCard.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Modal from '../../components/common/Modal.jsx';
import { formatCurrency, formatDate } from '../../utils/formatters.js';

const VENDOR_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'My Products', icon: Package },
  { id: 'rentals', label: 'My Rentals', icon: Calendar },
  { id: 'services', label: 'My Services', icon: Wrench },
  { id: 'orders', label: 'Incoming Orders', icon: ShoppingBag },
  { id: 'bookings', label: 'Rental Bookings', icon: Calendar },
  { id: 'store', label: 'Store Profile', icon: Store },
];

export default function VendorDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [collapsed, setCollapsed] = useState(false);

  const { firebaseUser, vendorProfile, isAdmin, refreshVendorProfile } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [rentals, setRentals] = useState([]);
  const [services, setServices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [bookings, setBookings] = useState([]);

  // Product modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    description: '',
    category: 'Stationery',
    price: 1500,
    discountPercent: 0,
    stock: 20,
    availability: true,
    imageUrl: GENERATED_IMAGES.stationery,
  });
  const [prodImageFile, setProdImageFile] = useState(null);

  // Rental modal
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
    pickupLocation: 'Student Union Tech Desk',
    rules: 'Return clean and undamaged on or before return date.',
    availability: true,
    imageUrl: GENERATED_IMAGES.rentalGear,
  });

  // Service modal
  const [srvModalOpen, setSrvModalOpen] = useState(false);
  const [editingSrv, setEditingSrv] = useState(null);
  const [srvForm, setSrvForm] = useState({
    name: '',
    category: 'Food Ordering',
    description: '',
    price: 450,
    priceUnit: 'per item',
    availability: true,
    imageUrl: GENERATED_IMAGES.food,
  });

  // Reject order modal
  const [rejectOrder, setRejectOrder] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  // Store profile form
  const [storeForm, setStoreForm] = useState({
    businessName: '',
    description: '',
    contactEmail: '',
    contactPhone: '',
    address: '',
  });

  useEffect(() => {
    if (vendorProfile) {
      setStoreForm({
        businessName: vendorProfile.businessName || '',
        description: vendorProfile.description || '',
        contactEmail: vendorProfile.contactEmail || '',
        contactPhone: vendorProfile.contactPhone || '',
        address: vendorProfile.address || '',
      });
    }
  }, [vendorProfile]);

  useEffect(() => {
    if (!firebaseUser) return undefined;
    const uid = firebaseUser.uid;
    const unsubProd = subscribeCollection('products', [where('ownerUid', '==', uid)], setProducts);
    const unsubRent = subscribeCollection('rentals', [where('ownerUid', '==', uid)], setRentals);
    const unsubSrv = subscribeCollection('services', [where('ownerUid', '==', uid)], setServices);
    const unsubOrd = subscribeCollection(
      'orders',
      [where('vendorIds', 'array-contains', uid)],
      (rows) => setOrders([...rows].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
    );
    const unsubBkg = subscribeCollection(
      'rentalBookings',
      [where('ownerUid', '==', uid)],
      (rows) => setBookings([...rows].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)))
    );

    return () => {
      unsubProd();
      unsubRent();
      unsubSrv();
      unsubOrd();
      unsubBkg();
    };
  }, [firebaseUser]);

  const stats = useMemo(() => {
    const pendingOrders = orders.filter((o) => ['Pending', 'Accepted', 'Preparing'].includes(o.orderStatus)).length;
    const completedOrders = orders.filter((o) => o.orderStatus === 'Completed').length;
    const revenue = orders
      .filter((o) => o.orderStatus !== 'Cancelled')
      .reduce((sum, o) => sum + Number(o.total || 0), 0);
    return {
      totalProducts: products.length + rentals.length + services.length,
      totalOrders: orders.length,
      pendingOrders,
      completedOrders,
      revenue,
    };
  }, [products, rentals, services, orders]);

  const effectiveVendorId = vendorProfile?.vendorId || 'vnd_admin_direct';
  const effectiveVendorName = vendorProfile?.businessName || 'CampusKit Partner';

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      let finalImg = prodForm.imageUrl;
      if (prodImageFile) {
        const up = await uploadFileToStorage(prodImageFile, `products/${firebaseUser.uid}`);
        finalImg = up.url || finalImg;
      }
      await saveProduct(
        {
          ...prodForm,
          images: [finalImg],
          vendorId: effectiveVendorId,
          ownerUid: firebaseUser.uid,
          vendorName: effectiveVendorName,
        },
        editingProd?.productId || null
      );
      setProdModalOpen(false);
      setEditingProd(null);
      setProdImageFile(null);
      addToast(editingProd ? 'Product updated' : 'Product added to marketplace');
    } catch (err) {
      addToast(err.message || 'Could not save product', 'error');
    }
  };

  const handleSaveRental = async (e) => {
    e.preventDefault();
    try {
      await saveRental(
        {
          ...rentForm,
          images: [rentForm.imageUrl],
          vendorId: effectiveVendorId,
          ownerUid: firebaseUser.uid,
          vendorName: effectiveVendorName,
        },
        editingRent?.rentalId || null
      );
      setRentModalOpen(false);
      setEditingRent(null);
      addToast(editingRent ? 'Rental item updated' : 'Rental item added');
    } catch (err) {
      addToast(err.message || 'Could not save rental', 'error');
    }
  };

  const handleSaveService = async (e) => {
    e.preventDefault();
    try {
      await saveService(
        {
          ...srvForm,
          image: srvForm.imageUrl,
          vendorId: effectiveVendorId,
          ownerUid: firebaseUser.uid,
          vendorName: effectiveVendorName,
        },
        editingSrv?.serviceId || null
      );
      setSrvModalOpen(false);
      setEditingSrv(null);
      addToast(editingSrv ? 'Service updated' : 'Service added');
    } catch (err) {
      addToast(err.message || 'Could not save service', 'error');
    }
  };

  const handleSaveStore = async (e) => {
    e.preventDefault();
    if (!vendorProfile) return;
    try {
      await updateVendorProfile(vendorProfile.vendorId, {
        ...storeForm,
        categories: vendorProfile.categories || [],
      });
      await refreshVendorProfile();
      addToast('Store profile updated');
    } catch (err) {
      addToast(err.message || 'Could not update store profile', 'error');
    }
  };

  if (vendorProfile && vendorProfile.approvalStatus !== 'approved' && !isAdmin) {
    return (
      <div className="ck-container" style={{ padding: '72px 24px' }}>
        <EmptyState
          icon={Store}
          title={`Vendor Store Status: ${vendorProfile.approvalStatus}`}
          description="Your vendor application must be approved by a CampusKit administrator before you can publish listings."
        />
      </div>
    );
  }

  return (
    <div className={`ck-dash-shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className="ck-dash-sidebar">
        <div className="ck-dash-sidebar-head">
          {!collapsed && <span className="ck-dash-role-title">Vendor Portal</span>}
          <button
            type="button"
            className="ck-btn ck-btn--ghost ck-btn--sm"
            aria-label="Toggle sidebar"
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {VENDOR_TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`ck-dash-nav-btn ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => setActiveTab(t.id)}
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
            <h1 style={{ fontSize: 24 }}>{effectiveVendorName}</h1>
            <p style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>
              Vendor Operations · Manage products, rentals, services, and incoming student orders.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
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
            <button
              type="button"
              className="ck-btn ck-btn--navy ck-btn--sm"
              onClick={() => {
                setEditingRent(null);
                setRentModalOpen(true);
              }}
            >
              <Plus size={15} />
              <span>Add Rental</span>
            </button>
          </div>
        </div>

        {activeTab === 'overview' && (
          <>
            <div className="ck-kpi-grid">
              <DashboardCard label="Active Listings" value={stats.totalProducts} subtext="Products, rentals & services" />
              <DashboardCard label="Total Orders" value={stats.totalOrders} subtext="Assigned to your store" />
              <DashboardCard label="Pending Orders" value={stats.pendingOrders} subtext="Needs fulfillment" accent="var(--ck-orange)" />
              <DashboardCard label="Revenue Summary" value={formatCurrency(stats.revenue)} subtext={`${stats.completedOrders} completed`} />
            </div>

            <div className="ck-panel">
              <div className="ck-panel-head">
                <h2 style={{ fontSize: 18 }}>Latest Incoming Orders</h2>
                <button type="button" className="ck-btn ck-btn--outline ck-btn--sm" onClick={() => setActiveTab('orders')}>
                  Manage Orders
                </button>
              </div>
              {orders.length === 0 ? (
                <EmptyState title="No orders yet" description="Orders containing your products or services will appear here." />
              ) : (
                <div className="ck-table-wrap">
                  <table className="ck-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Date</th>
                        <th>Customer</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 5).map((o) => (
                        <tr key={o.orderId}>
                          <td className="tabular-nums" style={{ fontWeight: 600 }}>{o.orderId}</td>
                          <td>{formatDate(o.createdAt)}</td>
                          <td>{o.deliveryInformation?.fullName || 'Student'}</td>
                          <td className="tabular-nums" style={{ fontWeight: 700 }}>{formatCurrency(o.total)}</td>
                          <td><StatusBadge status={o.orderStatus} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'products' && (
          <div className="ck-panel">
            <div className="ck-panel-head">
              <h2 style={{ fontSize: 20 }}>My Products ({products.length})</h2>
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
            {products.length === 0 ? (
              <EmptyState title="No products yet" description="Add your first product listing for students." />
            ) : (
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Availability</th>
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
                        <td>
                          <button
                            type="button"
                            className="ck-btn ck-btn--outline ck-btn--sm"
                            onClick={() => saveProduct({ ...p, availability: !p.availability }, p.productId)}
                          >
                            {p.availability ? 'Available' : 'Hidden'}
                          </button>
                        </td>
                        <td style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="ck-btn ck-btn--ghost ck-btn--sm"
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
                            <Edit3 size={15} />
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
            )}
          </div>
        )}

        {activeTab === 'rentals' && (
          <div className="ck-panel">
            <div className="ck-panel-head">
              <h2 style={{ fontSize: 20 }}>My Rental Equipment ({rentals.length})</h2>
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
            {rentals.length === 0 ? (
              <EmptyState title="No rental items listed" description="Add calculators, cameras, or lab gear for daily student rentals." />
            ) : (
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Category</th>
                      <th>Daily Price</th>
                      <th>Deposit</th>
                      <th>Available</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rentals.map((r) => (
                      <tr key={r.rentalId}>
                        <td style={{ fontWeight: 600 }}>{r.name}</td>
                        <td>{r.category}</td>
                        <td className="tabular-nums">{formatCurrency(r.dailyPrice)}/d</td>
                        <td className="tabular-nums">{formatCurrency(r.securityDeposit)}</td>
                        <td>{r.availability ? 'Yes' : 'No'}</td>
                        <td style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="ck-btn ck-btn--ghost ck-btn--sm"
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
                                rules: r.rules || '',
                                availability: r.availability,
                                imageUrl: r.images?.[0] || GENERATED_IMAGES.rentalGear,
                              });
                              setRentModalOpen(true);
                            }}
                          >
                            <Edit3 size={15} />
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
            )}
          </div>
        )}

        {activeTab === 'services' && (
          <div className="ck-panel">
            <div className="ck-panel-head">
              <h2 style={{ fontSize: 20 }}>My Food &amp; Campus Services ({services.length})</h2>
              <button
                type="button"
                className="ck-btn ck-btn--primary ck-btn--sm"
                onClick={() => {
                  setEditingSrv(null);
                  setSrvModalOpen(true);
                }}
              >
                <Plus size={15} />
                <span>Add Service / Dish</span>
              </button>
            </div>
            {services.length === 0 ? (
              <EmptyState title="No services listed" description="Add food dishes or printing/binding services." />
            ) : (
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Service / Item</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((s) => (
                      <tr key={s.serviceId}>
                        <td style={{ fontWeight: 600 }}>{s.name}</td>
                        <td>{s.category}</td>
                        <td className="tabular-nums">{formatCurrency(s.price)} ({s.priceUnit})</td>
                        <td>{s.availability ? 'Available' : 'Unavailable'}</td>
                        <td style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="ck-btn ck-btn--ghost ck-btn--sm"
                            onClick={() => {
                              setEditingSrv(s);
                              setSrvForm({
                                name: s.name,
                                category: s.category,
                                description: s.description || '',
                                price: s.price,
                                priceUnit: s.priceUnit || 'per item',
                                availability: s.availability,
                                imageUrl: s.image || GENERATED_IMAGES.food,
                              });
                              setSrvModalOpen(true);
                            }}
                          >
                            <Edit3 size={15} />
                          </button>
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
            )}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="ck-panel">
            <h2 style={{ fontSize: 20, marginBottom: 16 }}>Order Fulfillment ({orders.length})</h2>
            {orders.length === 0 ? (
              <EmptyState title="No incoming orders" description="New student orders will show up here automatically." />
            ) : (
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Student</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Update Fulfillment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.orderId}>
                        <td className="tabular-nums" style={{ fontWeight: 600 }}>{o.orderId}</td>
                        <td>
                          <div>{o.deliveryInformation?.fullName}</div>
                          <div style={{ fontSize: 12, color: 'var(--ck-text-secondary)' }}>
                            {o.deliveryInformation?.fulfillmentType} · {o.deliveryInformation?.phone}
                          </div>
                        </td>
                        <td>{(o.items || []).map((i) => `${i.quantity}× ${i.name}`).join(', ')}</td>
                        <td className="tabular-nums" style={{ fontWeight: 700 }}>{formatCurrency(o.total)}</td>
                        <td><StatusBadge status={o.orderStatus} /></td>
                        <td>
                          {o.orderStatus === 'Completed' || o.orderStatus === 'Cancelled' ? (
                            <span style={{ fontSize: 12.5, color: 'var(--ck-text-secondary)' }}>Finalized</span>
                          ) : (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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
                              </select>
                              <button
                                type="button"
                                className="ck-btn ck-btn--ghost ck-btn--sm"
                                style={{ color: 'var(--ck-danger)' }}
                                onClick={() => {
                                  setRejectOrder(o);
                                  setRejectReason('');
                                }}
                              >
                                Reject
                              </button>
                            </div>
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

        {activeTab === 'bookings' && (
          <div className="ck-panel">
            <h2 style={{ fontSize: 20, marginBottom: 16 }}>Rental Bookings ({bookings.length})</h2>
            {bookings.length === 0 ? (
              <EmptyState title="No rental bookings yet" description="Students reserving your equipment will appear here." />
            ) : (
              <div className="ck-table-wrap">
                <table className="ck-table">
                  <thead>
                    <tr>
                      <th>Booking ID</th>
                      <th>Item</th>
                      <th>Student</th>
                      <th>Dates</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.bookingId}>
                        <td className="tabular-nums" style={{ fontWeight: 600 }}>{b.bookingId}</td>
                        <td>{b.rentalName}</td>
                        <td>{b.studentName}</td>
                        <td className="tabular-nums">{b.startDate} → {b.endDate}</td>
                        <td><StatusBadge status={b.status} /></td>
                        <td>
                          {b.status === 'Completed' || b.status === 'Cancelled' ? (
                            <span style={{ fontSize: 12.5, color: 'var(--ck-text-secondary)' }}>Closed</span>
                          ) : (
                            <select
                              className="ck-select"
                              style={{ width: 'auto', minHeight: 34, padding: '4px 8px' }}
                              value={b.status}
                              onChange={(e) => {
                                const nextStatus = e.target.value;
                                updateRentalBookingStatus(b, {
                                  status: nextStatus,
                                  depositStatus:
                                    nextStatus === 'Returned' || nextStatus === 'Completed'
                                      ? 'refunded'
                                      : 'held',
                                });
                              }}
                            >
                              <option value="Pending">Pending</option>
                              <option value="Approved">Approved</option>
                              <option value="Ready for Pickup">Ready for Pickup</option>
                              <option value="Active">Active (Handed Over)</option>
                              <option value="Returned">Returned (Refund Deposit)</option>
                              <option value="Completed">Completed</option>
                              <option value="Overdue">Overdue</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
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

        {activeTab === 'store' && (
          <div className="ck-panel" style={{ maxWidth: 620 }}>
            <h2 style={{ fontSize: 20, marginBottom: 16 }}>Vendor Store Profile</h2>
            <form onSubmit={handleSaveStore} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="ck-field">
                <label className="ck-label" htmlFor="vs-name">Business Name</label>
                <input id="vs-name" className="ck-input" value={storeForm.businessName} onChange={(e) => setStoreForm({ ...storeForm, businessName: e.target.value })} required />
              </div>
              <div className="ck-field">
                <label className="ck-label" htmlFor="vs-desc">Description</label>
                <textarea id="vs-desc" className="ck-textarea" value={storeForm.description} onChange={(e) => setStoreForm({ ...storeForm, description: e.target.value })} />
              </div>
              <div className="ck-grid-2" style={{ gap: 12 }}>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="vs-email">Contact Email</label>
                  <input id="vs-email" className="ck-input" value={storeForm.contactEmail} onChange={(e) => setStoreForm({ ...storeForm, contactEmail: e.target.value })} />
                </div>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="vs-phone">Contact Phone</label>
                  <input id="vs-phone" className="ck-input" value={storeForm.contactPhone} onChange={(e) => setStoreForm({ ...storeForm, contactPhone: e.target.value })} />
                </div>
              </div>
              <div className="ck-field">
                <label className="ck-label" htmlFor="vs-addr">Campus Booth / Address</label>
                <input id="vs-addr" className="ck-input" value={storeForm.address} onChange={(e) => setStoreForm({ ...storeForm, address: e.target.value })} />
              </div>
              <button type="submit" className="ck-btn ck-btn--primary" style={{ alignSelf: 'flex-start' }}>
                Save Store Details
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Product Modal */}
      <Modal open={prodModalOpen} onClose={() => setProdModalOpen(false)} title={editingProd ? 'Edit Product' : 'Add Product'}>
        <form onSubmit={handleSaveProduct} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          <div className="ck-field">
            <label className="ck-label">Product Name</label>
            <input className="ck-input" value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} required />
          </div>
          <div className="ck-field">
            <label className="ck-label">Description</label>
            <textarea className="ck-textarea" value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} required />
          </div>
          <div className="ck-grid-2" style={{ gap: 12 }}>
            <div className="ck-field">
              <label className="ck-label">Category</label>
              <select className="ck-select" value={prodForm.category} onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}>
                <option value="Stationery">Stationery</option>
                <option value="Food and Snacks">Food and Snacks</option>
                <option value="Electronics">Electronics</option>
                <option value="Academic Essentials">Academic Essentials</option>
                <option value="Daily Essentials">Daily Essentials</option>
                <option value="Project Supplies">Project Supplies</option>
              </select>
            </div>
            <div className="ck-field">
              <label className="ck-label">Price (PKR)</label>
              <input type="number" step="1" min="0" className="ck-input" value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: Number(e.target.value) })} required />
            </div>
          </div>
          <div className="ck-grid-2" style={{ gap: 12 }}>
            <div className="ck-field">
              <label className="ck-label">Discount (%)</label>
              <input type="number" min="0" max="90" className="ck-input" value={prodForm.discountPercent} onChange={(e) => setProdForm({ ...prodForm, discountPercent: Number(e.target.value) })} />
            </div>
            <div className="ck-field">
              <label className="ck-label">Stock Quantity</label>
              <input type="number" min="0" className="ck-input" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: Number(e.target.value) })} required />
            </div>
          </div>
          <div className="ck-field">
            <label className="ck-label">Upload Image (Firebase Storage) or URL</label>
            <input className="ck-input" value={prodForm.imageUrl} onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })} placeholder="Image URL" />
            <label className="ck-btn ck-btn--outline ck-btn--sm" style={{ alignSelf: 'flex-start', marginTop: 6, cursor: 'pointer' }}>
              <Upload size={14} />
              <span>{prodImageFile ? prodImageFile.name : 'Choose File to Upload'}</span>
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => setProdImageFile(e.target.files?.[0] || null)} />
            </label>
          </div>
          <button type="submit" className="ck-btn ck-btn--primary">
            {editingProd ? 'Save Changes' : 'Create Product'}
          </button>
        </form>
      </Modal>

      {/* Rental Modal */}
      <Modal open={rentModalOpen} onClose={() => setRentModalOpen(false)} title={editingRent ? 'Edit Rental Item' : 'Add Rental Item'}>
        <form onSubmit={handleSaveRental} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          <div className="ck-field">
            <label className="ck-label">Item Name</label>
            <input className="ck-input" value={rentForm.name} onChange={(e) => setRentForm({ ...rentForm, name: e.target.value })} required />
          </div>
          <div className="ck-field">
            <label className="ck-label">Description</label>
            <textarea className="ck-textarea" value={rentForm.description} onChange={(e) => setRentForm({ ...rentForm, description: e.target.value })} required />
          </div>
          <div className="ck-grid-2" style={{ gap: 12 }}>
            <div className="ck-field">
              <label className="ck-label">Category</label>
              <select className="ck-select" value={rentForm.category} onChange={(e) => setRentForm({ ...rentForm, category: e.target.value })}>
                <option value="Calculators">Calculators</option>
                <option value="Cameras">Cameras</option>
                <option value="Projectors">Projectors</option>
                <option value="Laboratory Equipment">Laboratory Equipment</option>
                <option value="Project Equipment">Project Equipment</option>
                <option value="Formal Clothing">Formal Clothing</option>
                <option value="Presentation Equipment">Presentation Equipment</option>
              </select>
            </div>
            <div className="ck-field">
              <label className="ck-label">Daily Rate (PKR)</label>
              <input type="number" step="1" min="0" className="ck-input" value={rentForm.dailyPrice} onChange={(e) => setRentForm({ ...rentForm, dailyPrice: Number(e.target.value) })} required />
            </div>
          </div>
          <div className="ck-grid-2" style={{ gap: 12 }}>
            <div className="ck-field">
              <label className="ck-label">Security Deposit (PKR)</label>
              <input type="number" step="1" min="0" className="ck-input" value={rentForm.securityDeposit} onChange={(e) => setRentForm({ ...rentForm, securityDeposit: Number(e.target.value) })} required />
            </div>
            <div className="ck-field">
              <label className="ck-label">Replacement Value (PKR)</label>
              <input type="number" step="1" min="0" className="ck-input" value={rentForm.replacementValue} onChange={(e) => setRentForm({ ...rentForm, replacementValue: Number(e.target.value) })} />
            </div>
          </div>
          <div className="ck-field">
            <label className="ck-label">Pickup Location</label>
            <input className="ck-input" value={rentForm.pickupLocation} onChange={(e) => setRentForm({ ...rentForm, pickupLocation: e.target.value })} />
          </div>
          <button type="submit" className="ck-btn ck-btn--navy">
            {editingRent ? 'Update Rental Item' : 'Publish Rental Item'}
          </button>
        </form>
      </Modal>

      {/* Service Modal */}
      <Modal open={srvModalOpen} onClose={() => setSrvModalOpen(false)} title={editingSrv ? 'Edit Service' : 'Add Food or Service'}>
        <form onSubmit={handleSaveService} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          <div className="ck-field">
            <label className="ck-label">Service / Dish Name</label>
            <input className="ck-input" value={srvForm.name} onChange={(e) => setSrvForm({ ...srvForm, name: e.target.value })} required />
          </div>
          <div className="ck-grid-2" style={{ gap: 12 }}>
            <div className="ck-field">
              <label className="ck-label">Category</label>
              <select className="ck-select" value={srvForm.category} onChange={(e) => setSrvForm({ ...srvForm, category: e.target.value })}>
                <option value="Food Ordering">Food Ordering</option>
                <option value="Printing">Printing</option>
                <option value="Photocopying">Photocopying</option>
                <option value="Binding">Binding</option>
                <option value="Academic Services">Academic Services</option>
              </select>
            </div>
            <div className="ck-field">
              <label className="ck-label">Price (PKR)</label>
              <input type="number" step="1" min="0" className="ck-input" value={srvForm.price} onChange={(e) => setSrvForm({ ...srvForm, price: Number(e.target.value) })} required />
            </div>
          </div>
          <div className="ck-field">
            <label className="ck-label">Description</label>
            <textarea className="ck-textarea" value={srvForm.description} onChange={(e) => setSrvForm({ ...srvForm, description: e.target.value })} />
          </div>
          <button type="submit" className="ck-btn ck-btn--primary">Save Service</button>
        </form>
      </Modal>

      {/* Reject Order Modal */}
      <Modal open={Boolean(rejectOrder)} onClose={() => setRejectOrder(null)} title="Reject Order">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await updateOrderStatus(rejectOrder, {
              orderStatus: 'Cancelled',
              rejectionReason: rejectReason.trim(),
            });
            setRejectOrder(null);
            addToast('Order cancelled with reason');
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <p style={{ fontSize: 14, color: 'var(--ck-text-secondary)' }}>
            Provide a brief reason for rejecting order <strong>{rejectOrder?.orderId}</strong>. The student will be notified automatically.
          </p>
          <textarea
            className="ck-textarea"
            placeholder="Item out of stock, store closed, etc."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            required
          />
          <button type="submit" className="ck-btn ck-btn--danger">Confirm Rejection</button>
        </form>
      </Modal>
    </div>
  );
}
