import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, Minus, Plus, ShoppingBag, Star, Store } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase/config.js';
import { OperationType, handleFirestoreError } from '../../firebase/errors.js';
import { submitReview, subscribeCollection, where } from '../../firebase/firestore.js';
import { CATALOG_PRODUCTS } from '../../firebase/seedData.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import ImageWithFallback from '../../components/common/ImageWithFallback.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { formatCurrency, formatDate, getDiscountedPrice } from '../../utils/formatters.js';

export default function ProductDetailPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { firebaseUser, profile } = useAuth();
  const { addToCart, toggleWishlist, isWishlisted, setCartOpen } = useCart();
  const { addToast } = useToast();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'products', productId));
        if (active) {
          const fallback = CATALOG_PRODUCTS.find((p) => p.productId === productId) || null;
          setProduct(snap.exists() ? snap.data() : fallback);
          setLoading(false);
        }
      } catch (error) {
        if (active) {
          const fallback = CATALOG_PRODUCTS.find((p) => p.productId === productId) || null;
          if (fallback) {
            setProduct(fallback);
            setLoading(false);
            return;
          }
        }
        setLoading(false);
        handleFirestoreError(error, OperationType.GET, `products/${productId}`);
      }
    })();

    const unsubReviews = subscribeCollection(
      'reviews',
      [where('targetId', '==', productId)],
      (list) => setReviews(list)
    );

    return () => {
      active = false;
      unsubReviews();
    };
  }, [productId]);

  if (loading) {
    return (
      <div className="ck-container" style={{ padding: '48px 24px' }}>
        <div className="ck-skeleton" style={{ height: 420 }} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="ck-container" style={{ padding: '64px 24px' }}>
        <EmptyState
          title="Product not found"
          description="This item may have been removed or is no longer available."
          action={<Link to="/buy" className="ck-btn ck-btn--primary">Back to Products</Link>}
        />
      </div>
    );
  }

  const images = product.images?.length ? product.images : [''];
  const finalPrice = getDiscountedPrice(product.price, product.discountPercent);
  const inStock = product.availability && Number(product.stock || 0) > 0;
  const saved = isWishlisted(product.productId);

  const handleAdd = (goCheckout = false) => {
    if (!inStock) return;
    addToCart(
      {
        id: product.productId,
        type: 'product',
        name: product.name,
        price: product.price,
        discountPercent: product.discountPercent || 0,
        image: images[0],
        vendorId: product.vendorId,
        ownerUid: product.ownerUid,
        vendorName: product.vendorName,
      },
      quantity
    );
    if (goCheckout) {
      navigate('/checkout');
    } else {
      addToast(`Added ${quantity} × "${product.name}" to cart`);
      setCartOpen(true);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!firebaseUser) {
      addToast('Sign in to submit a review', 'error');
      return;
    }
    if (comment.trim().length < 3) {
      addToast('Please write a brief review comment', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await submitReview({
        studentId: firebaseUser.uid,
        studentName: profile?.fullName || firebaseUser.displayName || 'Student',
        targetType: 'product',
        targetId: product.productId,
        rating,
        comment,
      });
      setComment('');
      addToast('Review published');
    } catch (err) {
      addToast(err.message || 'Could not post review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="ck-container" style={{ paddingTop: 32, paddingBottom: 72 }}>
      <Link to="/buy" className="ck-btn ck-btn--ghost ck-btn--sm" style={{ marginBottom: 20 }}>
        <ArrowLeft size={16} />
        <span>Back to Marketplace</span>
      </Link>

      <div className="ck-pdp-grid">
        <div>
          <div className="ck-pdp-gallery">
            <ImageWithFallback
              src={images[activeImageIdx]}
              alt={product.name}
              fallbackTitle={product.name}
            />
          </div>
          {images.length > 1 && (
            <div className="ck-pdp-thumbs">
              {images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  className={`ck-pdp-thumb ${activeImageIdx === i ? 'active' : ''}`}
                  onClick={() => setActiveImageIdx(i)}
                >
                  <ImageWithFallback src={img} alt={`${product.name} ${i + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ck-purchase-box">
          <div className="ck-meta-line">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span>{inStock ? `${product.stock} units available` : 'Out of stock'}</span>
          </div>

          <h1 style={{ fontSize: 'clamp(1.6rem, 2.6vw, 2.15rem)' }}>{product.name}</h1>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span className="ck-price" style={{ fontSize: 26 }}>{formatCurrency(finalPrice)}</span>
            {product.discountPercent > 0 && (
              <>
                <span className="ck-price-old" style={{ fontSize: 16 }}>{formatCurrency(product.price)}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ck-teal)' }}>
                  Save {product.discountPercent}%
                </span>
              </>
            )}
          </div>

          <p style={{ color: 'var(--ck-text-secondary)', lineHeight: 1.65 }}>{product.description}</p>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              backgroundColor: 'var(--ck-canvas)',
              borderRadius: 10,
              border: '1px solid var(--ck-border)',
              fontSize: 13.5,
            }}
          >
            <Store size={17} color="var(--ck-teal)" />
            <span>
              Sold by <strong>{product.vendorName || 'CampusKit Partner'}</strong>
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div className="ck-qty-stepper">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                <Minus size={14} />
              </button>
              <span className="tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(product.stock || 25, q + 1))}
              >
                <Plus size={14} />
              </button>
            </div>

            <button
              type="button"
              className="ck-btn ck-btn--outline ck-btn--sm"
              onClick={() => {
                if (!firebaseUser) {
                  addToast('Sign in to save items to your wishlist', 'error');
                  return;
                }
                toggleWishlist({
                  id: product.productId,
                  type: 'product',
                  name: product.name,
                  price: finalPrice,
                  image: images[0],
                  category: product.category,
                });
              }}
            >
              <Heart size={15} fill={saved ? 'var(--ck-pink)' : 'none'} color={saved ? 'var(--ck-pink)' : 'currentColor'} />
              <span>{saved ? 'Saved' : 'Wishlist'}</span>
            </button>
          </div>

          <div className="ck-pdp-actions-grid">
            <button
              type="button"
              className="ck-btn ck-btn--primary ck-btn--lg"
              disabled={!inStock}
              onClick={() => handleAdd(false)}
            >
              <ShoppingBag size={16} />
              <span>Add to Cart</span>
            </button>
            <button
              type="button"
              className="ck-btn ck-btn--navy ck-btn--lg"
              disabled={!inStock}
              onClick={() => handleAdd(true)}
            >
              <span>Buy Now</span>
            </button>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <div style={{ marginTop: 56, paddingTop: 40, borderTop: '1px solid var(--ck-border)' }}>
        <h2 style={{ fontSize: 22, marginBottom: 20 }}>Student Reviews ({reviews.length})</h2>
        <div className="ck-grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {reviews.length === 0 ? (
              <EmptyState title="No reviews yet" description="Be the first student to review this product." />
            ) : (
              reviews.map((rev) => (
                <div key={rev.reviewId} className="ck-card" style={{ padding: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong>{rev.studentName}</strong>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
                      <Star size={14} fill="var(--ck-yellow)" color="var(--ck-orange)" />
                      <span className="tabular-nums">{rev.rating}/5</span>
                    </span>
                  </div>
                  <p style={{ fontSize: 14, color: 'var(--ck-text-secondary)' }}>{rev.comment}</p>
                  <div style={{ fontSize: 12, color: 'var(--ck-text-secondary)', marginTop: 8 }}>
                    {formatDate(rev.createdAt)}
                  </div>
                </div>
              ))
            )}
          </div>

          <form className="ck-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }} onSubmit={handleReviewSubmit}>
            <h3 style={{ fontSize: 18 }}>Write a Review</h3>
            <div className="ck-field">
              <label className="ck-label" htmlFor="rev-rating">Rating</label>
              <select
                id="rev-rating"
                className="ck-select"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
              >
                <option value={5}>5 — Excellent</option>
                <option value={4}>4 — Very Good</option>
                <option value={3}>3 — Solid</option>
                <option value={2}>2 — Fair</option>
                <option value={1}>1 — Poor</option>
              </select>
            </div>
            <div className="ck-field">
              <label className="ck-label" htmlFor="rev-comment">Your Experience</label>
              <textarea
                id="rev-comment"
                className="ck-textarea"
                placeholder="Share how this helped your coursework or campus routine..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="ck-btn ck-btn--primary" disabled={submittingReview}>
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
