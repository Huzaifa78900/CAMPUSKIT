import { useEffect, useState } from 'react';
import { subscribeCollection } from '../../firebase/firestore.js';
import { CATALOG_BUNDLES } from '../../firebase/seedData.js';
import BundleCard from '../../components/cards/BundleCard.jsx';
import { CardGridSkeleton } from '../../components/common/Skeleton.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';

export default function BundlesPage() {
  const [bundles, setBundles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribeCollection('bundles', [], (list) => {
      const active = list.filter((b) => b.active !== false);
      setBundles(active.length > 0 ? active : CATALOG_BUNDLES.filter((b) => b.active !== false));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  return (
    <div>
      <section className="ck-page-banner">
        <div className="ck-container">
          <div className="ck-section-kicker">Curated Academic Packages</div>
          <h1 className="ck-section-title">Student Study Bundles</h1>
          <p className="ck-section-subtitle">
            Save up to 30% compared to buying items separately. Pre-packed Exam Survival, Assignment, Project, and Presentation kits ready for campus pickup.
          </p>
        </div>
      </section>

      <section className="ck-section" style={{ paddingTop: 36 }}>
        <div className="ck-container">
          {loading ? (
            <CardGridSkeleton count={4} />
          ) : bundles.length === 0 ? (
            <EmptyState
              title="No active bundles available"
              description="Check back soon or ask an administrator to publish semester bundles."
            />
          ) : (
            <div className="ck-grid-2">
              {bundles.map((bundle) => (
                <BundleCard key={bundle.bundleId} bundle={bundle} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
