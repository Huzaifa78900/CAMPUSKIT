import { Link } from 'react-router-dom';
import { Heart, ShoppingBag } from 'lucide-react';
import ImageWithFallback from '../common/ImageWithFallback.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatCurrency, getDiscountedPrice } from '../../utils/formatters.js';

export default function ProductCard({ product }) {
  const { addToCart, toggleWishlist, isWishlisted, setCartOpen } = useCart();
  const { addToast } = useToast();
  const { firebaseUser } = useAuth();

  const finalPrice = getDiscountedPrice(product.price, product.discountPercent);
  const inStock = product.availability && Number(product.stock || 0) > 0;
  const saved = isWishlisted(product.productId);

  const handleAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock) return;
    addToCart({
      id: product.productId,
      type: 'product',
      name: product.name,
      price: product.price,
      discountPercent: product.discountPercent || 0,
      image: product.images?.[0] || '',
      vendorId: product.vendorId,
      ownerUid: product.ownerUid,
      vendorName: product.vendorName,
    });
    addToast(`Added "${product.name}" to cart`);
    setCartOpen(true);
  };

  const handleWish = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!firebaseUser) {
      addToast('Sign in to save items to your wishlist', 'error');
      return;
    }
    toggleWishlist({
      id: product.productId,
      type: 'product',
      name: product.name,
      price: finalPrice,
      image: product.images?.[0] || '',
      category: product.category,
    });
    addToast(saved ? 'Removed from wishlist' : 'Saved to wishlist');
  };

  return (
    <article className="ck-card ck-card--interactive">
      <Link to={`/buy/${product.productId}`} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div className="ck-card-media">
          <ImageWithFallback
            src={product.images?.[0]}
            alt={product.name}
            fallbackTitle={product.name}
          />
          <button
            type="button"
            onClick={handleWish}
            aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: '1px solid var(--ck-border)',
              backgroundColor: 'rgba(255,255,255,0.92)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: saved ? 'var(--ck-pink)' : 'var(--ck-navy)',
            }}
          >
            <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
          </button>
        </div>
        <div className="ck-card-body" style={{ flex: 1 }}>
          <div className="ck-meta-line">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span>{inStock ? `${product.stock} in stock` : 'Out of stock'}</span>
            {product.discountPercent > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span style={{ color: 'var(--ck-teal)', fontWeight: 700 }}>{product.discountPercent}% off</span>
              </>
            )}
          </div>
          <h3 className="ck-card-title">{product.name}</h3>
          <p className="ck-card-desc">
            {product.vendorName || 'CampusKit Partner'}
          </p>
          <div className="ck-card-footer">
            <div>
              <span className="ck-price">{formatCurrency(finalPrice)}</span>
              {product.discountPercent > 0 && (
                <span className="ck-price-old">{formatCurrency(product.price)}</span>
              )}
            </div>
            <button
              type="button"
              className="ck-btn ck-btn--primary ck-btn--sm"
              disabled={!inStock}
              onClick={handleAdd}
            >
              <ShoppingBag size={14} />
              <span>{inStock ? 'Add' : 'Sold Out'}</span>
            </button>
          </div>
        </div>
      </Link>
    </article>
  );
}
