import { useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import ImageWithFallback from '../common/ImageWithFallback.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export default function CartDrawer() {
  const { items, cartOpen, setCartOpen, updateQuantity, removeFromCart, subtotal, itemCount } = useCart();
  const navigate = useNavigate();

  if (!cartOpen) return null;

  return (
    <div
      className="ck-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCartOpen(false);
      }}
    >
      <div className="ck-drawer">
        <div className="ck-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingBag size={20} color="var(--ck-teal)" />
            <h3 style={{ fontSize: 18 }}>Your Cart ({itemCount})</h3>
          </div>
          <button
            type="button"
            className="ck-btn ck-btn--ghost ck-btn--sm"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart"
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {items.length === 0 ? (
            <div className="ck-empty" style={{ marginTop: 24 }}>
              <ShoppingBag size={30} color="var(--ck-teal)" />
              <h4>Your cart is empty</h4>
              <p style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>
                Browse stationery, campus meals, or curated study bundles to get started.
              </p>
              <button
                type="button"
                className="ck-btn ck-btn--primary ck-btn--sm"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/buy');
                }}
              >
                Explore Products
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.type}_${item.id}`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '68px 1fr',
                  gap: 12,
                  paddingBottom: 14,
                  borderBottom: '1px solid var(--ck-border)',
                }}
              >
                <div style={{ width: 68, height: 58, borderRadius: 8, overflow: 'hidden', background: 'var(--ck-canvas)' }}>
                  <ImageWithFallback src={item.image} alt={item.name} fallbackTitle={item.name} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--ck-navy)' }}>{item.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id, item.type)}
                      aria-label={`Remove ${item.name}`}
                      style={{ background: 'transparent', border: 'none', color: 'var(--ck-text-secondary)', padding: 2 }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="ck-meta-line">
                    <span style={{ textTransform: 'capitalize' }}>{item.type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatCurrency(item.price)} each</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                    <div className="ck-qty-stepper">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => updateQuantity(item.id, item.type, item.quantity - 1)}
                      >
                        <Minus size={13} />
                      </button>
                      <span className="tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => updateQuantity(item.id, item.type, item.quantity + 1)}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <span className="ck-price" style={{ fontSize: 14.5 }}>
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div style={{ padding: 20, borderTop: '1px solid var(--ck-border)', backgroundColor: 'var(--ck-canvas)' }}>
            <div className="ck-breakdown-row ck-breakdown-row--total" style={{ marginBottom: 14, borderTop: 'none', paddingTop: 0 }}>
              <span>Subtotal</span>
              <span className="tabular-nums">{formatCurrency(subtotal)}</span>
            </div>
            <button
              type="button"
              className="ck-btn ck-btn--primary ck-btn--full ck-btn--lg"
              onClick={() => {
                setCartOpen(false);
                navigate('/checkout');
              }}
            >
              <span>Proceed to Checkout</span>
              <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
