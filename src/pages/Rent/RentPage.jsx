import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { subscribeCollection } from '../../firebase/firestore.js';
import { CATALOG_RENTALS } from '../../firebase/seedData.js';
import RentalCard from '../../components/cards/RentalCard.jsx';
import { CardGridSkeleton } from '../../components/common/Skeleton.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';

const RENTAL_CATEGORIES = [
  'All',
  'Calculators',
  'Cameras',
  'Projectors',
  'Laboratory Equipment',
  'Project Equipment',
  'Formal Clothing',
  'Presentation Equipment',
];

export default function RentPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [rentals, setRentals] = useState([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState(searchParams.get('cat') || 'All');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  useEffect(() => {
    const unsub = subscribeCollection('rentals', [], (list) => {
      setRentals(list);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const catParam = searchParams.get('cat');
    if (catParam !== null) setCategory(catParam);
  }, [searchParams]);

  const activeRentals = rentals.length > 0 ? rentals : CATALOG_RENTALS;

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const list = activeRentals.filter((r) => {
      if (category !== 'All' && r.category !== category) return false;
      if (term) {
        const hay = `${r.name} ${r.description} ${r.category} ${r.vendorName}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
    if (sortBy === 'daily-asc') return [...list].sort((a, b) => a.dailyPrice - b.dailyPrice);
    if (sortBy === 'daily-desc') return [...list].sort((a, b) => b.dailyPrice - a.dailyPrice);
    return list;
  }, [activeRentals, category, searchTerm, sortBy]);

  return (
    <div>
      <section className="ck-page-banner">
        <div className="ck-container">
          <div className="ck-section-kicker">Buy Less. Rent More.</div>
          <h1 className="ck-section-title">Campus Equipment Rentals</h1>
          <p className="ck-section-subtitle">
            Rent expensive calculators, DSLR cameras, lab gear, projectors, and formal attire only for the days you need them. Refundable security deposits tracked transparently.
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
                placeholder="Search calculators, cameras, lab gear, blazers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              className="ck-select"
              style={{ width: 'auto' }}
              aria-label="Sort rentals"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="featured">Sort: Featured</option>
              <option value="daily-asc">Daily Rate: Low to High</option>
              <option value="daily-desc">Daily Rate: High to Low</option>
            </select>
          </div>

          <div style={{ marginBottom: 24, overflowX: 'auto' }}>
            <div className="ck-tabs">
              {RENTAL_CATEGORIES.map((cat) => (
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
              title="No rentals match your filter"
              description="Clear filters or explore another rental equipment category."
              action={
                <button
                  type="button"
                  className="ck-btn ck-btn--outline"
                  onClick={() => {
                    setCategory('All');
                    setSearchTerm('');
                  }}
                >
                  Show All Rentals
                </button>
              }
            />
          ) : (
            <div className="ck-grid-3">
              {filtered.map((rental) => (
                <RentalCard key={rental.rentalId} rental={rental} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
