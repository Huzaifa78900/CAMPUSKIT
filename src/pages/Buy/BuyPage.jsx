import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { subscribeCollection } from '../../firebase/firestore.js';
import { CATALOG_PRODUCTS } from '../../firebase/seedData.js';
import { formatCurrency, getDiscountedPrice } from '../../utils/formatters.js';
import ProductCard from '../../components/cards/ProductCard.jsx';
import { CardGridSkeleton } from '../../components/common/Skeleton.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';

const PRODUCT_CATEGORIES = [
  'All',
  'Stationery',
  'Food and Snacks',
  'Electronics',
  'Academic Essentials',
  'Daily Essentials',
  'Project Supplies',
];

export default function BuyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('cat') || 'All');
  const [maxPrice, setMaxPrice] = useState(25000);
  const [sortBy, setSortBy] = useState('featured');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  useEffect(() => {
    const unsub = subscribeCollection('products', [], (list) => {
      setProducts(list);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const catParam = searchParams.get('cat');
    if (qParam !== null) setSearchTerm(qParam);
    if (catParam !== null) setCategory(catParam);
  }, [searchParams]);

  const activeProducts = products.length > 0 ? products : CATALOG_PRODUCTS;

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const list = activeProducts.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      const effPrice = getDiscountedPrice(p.price, p.discountPercent);
      if (effPrice > maxPrice) return false;
      if (onlyAvailable && (!p.availability || Number(p.stock || 0) <= 0)) return false;
      if (term) {
        const hay = `${p.name} ${p.description} ${p.category} ${p.vendorName}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort(
        (a, b) =>
          getDiscountedPrice(a.price, a.discountPercent) -
          getDiscountedPrice(b.price, b.discountPercent)
      );
    }
    if (sortBy === 'price-desc') {
      return [...list].sort(
        (a, b) =>
          getDiscountedPrice(b.price, b.discountPercent) -
          getDiscountedPrice(a.price, a.discountPercent)
      );
    }
    return list;
  }, [activeProducts, category, maxPrice, onlyAvailable, searchTerm, sortBy]);

  return (
    <div>
      <section className="ck-page-banner">
        <div className="ck-container">
          <div className="ck-section-kicker">CampusKit Marketplace</div>
          <h1 className="ck-section-title">Buy Student Essentials</h1>
          <p className="ck-section-subtitle">
            Browse verified stationery, study snacks, electronics, and academic supplies from campus partners.
          </p>
        </div>
      </section>

      <section className="ck-section" style={{ paddingTop: 32 }}>
        <div className="ck-container">
          <div className="ck-filter-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 260px' }}>
              <Search size={17} color="var(--ck-text-secondary)" />
              <input
                type="search"
                className="ck-input"
                placeholder="Search products, vendors, or categories..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="tabular-nums">Max: {formatCurrency(maxPrice)}</span>
                <input
                  type="range"
                  min={500}
                  max={25000}
                  step={500}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                />
              </label>

              <select
                className="ck-select"
                style={{ width: 'auto' }}
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>

              <label style={{ fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={onlyAvailable}
                  onChange={(e) => setOnlyAvailable(e.target.checked)}
                />
                <span>In stock only</span>
              </label>
            </div>
          </div>

          <div style={{ marginBottom: 24, overflowX: 'auto' }}>
            <div className="ck-tabs">
              {PRODUCT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`ck-tab ${category === cat ? 'active' : ''}`}
                  onClick={() => {
                    setCategory(cat);
                    setSearchParams(cat === 'All' ? {} : { cat });
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <CardGridSkeleton count={6} />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No matching products found"
              description="Try adjusting your category filter, search query, or maximum price range."
              action={
                <button
                  type="button"
                  className="ck-btn ck-btn--outline"
                  onClick={() => {
                    setSearchTerm('');
                    setCategory('All');
                    setMaxPrice(25000);
                    setOnlyAvailable(false);
                  }}
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <div className="ck-grid-3">
              {filtered.map((product) => (
                <ProductCard key={product.productId} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
