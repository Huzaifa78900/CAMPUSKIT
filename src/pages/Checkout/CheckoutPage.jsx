import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, ShoppingBag, Tag } from 'lucide-react';
import { createOrder, fetchCollection } from '../../firebase/firestore.js';
import { CATALOG_PROMOTIONS } from '../../firebase/seedData.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export default function CheckoutPage() {
  const { firebaseUser, profile } = useAuth();
  const { items, subtotal, clearCart } = useCart();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [university, setUniversity] = useState('');
  const [fulfillmentType, setFulfillmentType] = useState('Pickup');
  const [address, setAddress] = useState('Student Union Ground Floor, Unit 4');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash on Pickup');

  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promotions, setPromotions] = useState([]);
  const [placing, setPlacing] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    if (profile) {
      setFullName((prev) => prev || profile.fullName || '');
      setPhone((prev) => prev || profile.phone || '');
      setUniversity((prev) => prev || profile.university || '');
    }
  }, [profile]);

  useEffect(() => {
    fetchCollection('promotions')
      .then((list) => {
        const active = (list || []).filter((p) => p.active);
        setPromotions(active.length > 0 ? active : CATALOG_PROMOTIONS);
      })
      .catch(() => {
        setPromotions(CATALOG_PROMOTIONS);
      });
  }, []);

  const deliveryFee = fulfillmentType === 'Delivery' && items.length > 0 ? 150 : 0;
  const discountAmount = appliedPromo
    ? Math.round((subtotal * Number(appliedPromo.discountPercent || 0)) / 100)
    : 0;
  const finalTotal = Math.max(0, Math.round(subtotal + deliveryFee - discountAmount));

  const handleApplyPromo = () => {
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) return;
    const found = promotions.find((p) => p.code?.toUpperCase() === code && p.active);
    if (!found) {
      addToast('Invalid or expired promo code', 'error');
      return;
    }
    setAppliedPromo(found);
    addToast(`Applied ${found.code} (${found.discountPercent}% off)`);
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!firebaseUser) {
      navigate('/auth', { state: { from: '/checkout' } });
      return;
    }
    if (items.length === 0) return;
    if (!fullName.trim() || !phone.trim() || !university.trim()) {
      addToast('Please fill in your name, phone number, and university', 'error');
      return;
    }

    setPlacing(true);
    try {
      const types = new Set(items.map((i) => i.type));
      const orderType = types.size > 1 ? 'mixed' : items[0].type || 'product';
      const orderId = await createOrder({
        studentId: firebaseUser.uid,
        items,
        orderType,
        subtotal,
        deliveryFee,
        discount: discountAmount,
        promoCode: appliedPromo?.code || '',
        total: finalTotal,
        paymentMethod,
        deliveryInformation: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          university: university.trim(),
          fulfillmentType,
          address: address.trim(),
          notes: notes.trim(),
        },
      });

      setConfirmedOrder({
        orderId,
        total: finalTotal,
        paymentMethod,
        fulfillmentType,
        itemCount: items.length,
      });
      clearCart();
      addToast(`Order ${orderId} confirmed!`);
    } catch (err) {
      addToast(err.message || 'Could not place order', 'error');
    } finally {
      setPlacing(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="ck-container" style={{ paddingTop: 64, paddingBottom: 72 }}>
        <div className="ck-panel" style={{ maxWidth: 620, margin: '0 auto', textAlign: 'center', padding: 36 }}>
          <CheckCircle2 size={46} color="var(--ck-success)" style={{ margin: '0 auto 14px' }} />
          <h1 style={{ fontSize: 28, marginBottom: 8 }}>Order Confirmed!</h1>
          <p style={{ color: 'var(--ck-text-secondary)', marginBottom: 22 }}>
            Your order has been stored in CampusKit and routed to the vendor for preparation.
          </p>

          <div className="ck-breakdown-box" style={{ textAlign: 'left', marginBottom: 24 }}>
            <div className="ck-breakdown-row">
              <span>Order Reference</span>
              <strong className="tabular-nums">{confirmedOrder.orderId}</strong>
            </div>
            <div className="ck-breakdown-row">
              <span>Fulfillment</span>
              <strong>{confirmedOrder.fulfillmentType}</strong>
            </div>
            <div className="ck-breakdown-row">
              <span>Payment Method</span>
              <strong>{confirmedOrder.paymentMethod}</strong>
            </div>
            <div className="ck-breakdown-row ck-breakdown-row--total">
              <span>Final Total</span>
              <span className="tabular-nums">{formatCurrency(confirmedOrder.total)}</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/dashboard/student?tab=orders" className="ck-btn ck-btn--primary">
              Track Order in Dashboard
            </Link>
            <Link to="/buy" className="ck-btn ck-btn--outline">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="ck-container" style={{ paddingTop: 64, paddingBottom: 72 }}>
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Add products, study bundles, or campus food items before checking out."
          action={<Link to="/buy" className="ck-btn ck-btn--primary">Explore Products</Link>}
        />
      </div>
    );
  }

  return (
    <div className="ck-container" style={{ paddingTop: 36, paddingBottom: 72 }}>
      <div style={{ marginBottom: 28 }}>
        <div className="ck-section-kicker">CampusKit Checkout</div>
        <h1 className="ck-section-title">Complete Your Order</h1>
      </div>

      <div className="ck-checkout-grid">
        <form className="ck-panel" onSubmit={handlePlaceOrder} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ fontSize: 19 }}>Student &amp; Delivery Information</h2>

          <div className="ck-grid-2" style={{ gap: 14 }}>
            <div className="ck-field">
              <label className="ck-label" htmlFor="co-name">Student Full Name</label>
              <input
                id="co-name"
                type="text"
                className="ck-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="ck-field">
              <label className="ck-label" htmlFor="co-phone">Phone Number</label>
              <input
                id="co-phone"
                type="tel"
                className="ck-input"
                placeholder="+92 300 0000000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="ck-field">
            <label className="ck-label" htmlFor="co-uni">University</label>
            <input
              id="co-uni"
              type="text"
              className="ck-input"
              placeholder="Your university campus"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              required
            />
          </div>

          <div className="ck-grid-2" style={{ gap: 14 }}>
            <div className="ck-field">
              <label className="ck-label" htmlFor="co-fulfill">Pickup or Delivery</label>
              <select
                id="co-fulfill"
                className="ck-select"
                value={fulfillmentType}
                onChange={(e) => {
                  const val = e.target.value;
                  setFulfillmentType(val);
                  if (val === 'Pickup') {
                    setAddress('Student Union Ground Floor, Unit 4');
                    setPaymentMethod('Cash on Pickup');
                  } else {
                    setAddress('');
                    setPaymentMethod('Cash on Delivery');
                  }
                }}
              >
                <option value="Pickup">Campus Hub Pickup (Free)</option>
                <option value="Delivery">Hostel / Campus Delivery (+PKR 150)</option>
              </select>
            </div>

            <div className="ck-field">
              <label className="ck-label" htmlFor="co-pay">Payment Method</label>
              <select
                id="co-pay"
                className="ck-select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="Cash on Pickup">Cash on Pickup</option>
                <option value="Cash on Delivery">Cash on Delivery</option>
                <option value="Manual Payment Confirmation">Manual Payment Confirmation</option>
              </select>
            </div>
          </div>

          <div className="ck-field">
            <label className="ck-label" htmlFor="co-addr">
              {fulfillmentType === 'Pickup' ? 'Pickup Booth' : 'Dorm / Campus Delivery Address'}
            </label>
            <input
              id="co-addr"
              type="text"
              className="ck-input"
              placeholder="Hall name, room number, or campus building..."
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />
          </div>

          <div className="ck-field">
            <label className="ck-label" htmlFor="co-notes">Order Notes (Optional)</label>
            <textarea
              id="co-notes"
              className="ck-textarea"
              placeholder="Gate code, allergy note, or preferred pickup window..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button type="submit" className="ck-btn ck-btn--primary ck-btn--lg" disabled={placing}>
            {placing ? 'Placing Order...' : firebaseUser ? `Place Order (${formatCurrency(finalTotal)})` : 'Sign In to Complete Order'}
          </button>
        </form>

        <aside className="ck-panel" style={{ position: 'sticky', top: 96 }}>
          <h2 style={{ fontSize: 19, marginBottom: 16 }}>Order Summary</h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
            {items.map((item) => (
              <div
                key={`${item.type}_${item.id}`}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14 }}
              >
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span className="tabular-nums" style={{ fontWeight: 600 }}>
                  {formatCurrency(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <input
              type="text"
              className="ck-input"
              placeholder="Promo code (e.g. STUDY15)"
              value={promoCodeInput}
              onChange={(e) => setPromoCodeInput(e.target.value)}
            />
            <button type="button" className="ck-btn ck-btn--outline" onClick={handleApplyPromo}>
              <Tag size={15} />
              <span>Apply</span>
            </button>
          </div>

          <div className="ck-breakdown-box">
            <div className="ck-breakdown-row">
              <span>Product Subtotal</span>
              <span className="tabular-nums">{formatCurrency(subtotal)}</span>
            </div>
            <div className="ck-breakdown-row">
              <span>Delivery Fee</span>
              <span className="tabular-nums">{formatCurrency(deliveryFee)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="ck-breakdown-row" style={{ color: 'var(--ck-teal)', fontWeight: 600 }}>
                <span>Discount ({appliedPromo.code})</span>
                <span className="tabular-nums">-{formatCurrency(discountAmount)}</span>
              </div>
            )}
            <div className="ck-breakdown-row ck-breakdown-row--total">
              <span>Total</span>
              <span className="tabular-nums">{formatCurrency(finalTotal)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
