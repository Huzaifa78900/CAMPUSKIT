import { PackageCheck, ShoppingBag } from 'lucide-react';
import ImageWithFallback from '../common/ImageWithFallback.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export default function BundleCard({ bundle }) {
  const { addToCart, setCartOpen } = useCart();
  const { addToast } = useToast();

  const savings = Math.max(0, Number(bundle.originalPrice || 0) - Number(bundle.bundlePrice || 0));

  const handleAddBundle = () => {
    addToCart({
      id: bundle.bundleId,
      type: 'bundle',
      name: bundle.name,
      price: bundle.bundlePrice,
      image: bundle.image || '',
      vendorId: 'campuskit',
      ownerUid: '',
      vendorName: 'CampusKit Bundles',
    });
    addToast(`Added "${bundle.name}" to cart`);
    setCartOpen(true);
  };

  return (
    <article className="ck-bundle-card">
      <div className="ck-bundle-img">
        <ImageWithFallback src={bundle.image} alt={bundle.name} fallbackTitle={bundle.name} />
      </div>
      <div className="ck-bundle-body">
        <div className="ck-meta-line">
          <PackageCheck size={14} color="var(--ck-teal)" />
          <span>Academic Package</span>
          <span aria-hidden="true">·</span>
          <span style={{ color: 'var(--ck-teal)', fontWeight: 700 }}>
            Save {formatCurrency(savings)}
          </span>
        </div>
        <h3 style={{ fontSize: 19 }}>{bundle.name}</h3>
        <p className="ck-card-desc">{bundle.description}</p>
        <ul className="ck-bundle-list">
          {(bundle.items || []).map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
        <div className="ck-card-footer">
          <div>
            <span className="ck-price">{formatCurrency(bundle.bundlePrice)}</span>
            <span className="ck-price-old">{formatCurrency(bundle.originalPrice)}</span>
          </div>
          <button type="button" className="ck-btn ck-btn--primary ck-btn--sm" onClick={handleAddBundle}>
            <ShoppingBag size={14} />
            <span>Add Bundle to Cart</span>
          </button>
        </div>
      </div>
    </article>
  );
}
