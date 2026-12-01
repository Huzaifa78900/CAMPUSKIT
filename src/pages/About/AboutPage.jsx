import { Link } from 'react-router-dom';
import { BookOpen, Repeat, ShieldCheck, Store } from 'lucide-react';
import { GENERATED_IMAGES } from '../../firebase/seedData.js';
import ImageWithFallback from '../../components/common/ImageWithFallback.jsx';

export default function AboutPage() {
  return (
    <div>
      <section className="ck-page-banner">
        <div className="ck-container">
          <div className="ck-section-kicker">Our Mission</div>
          <h1 className="ck-section-title">Buy Less. Rent More. Study Better.</h1>
          <p className="ck-section-subtitle">
            CampusKit exists so students never have to overpay for one-semester calculators, lab equipment, or scattered campus errands.
          </p>
        </div>
      </section>

      <section className="ck-section">
        <div className="ck-container ck-hero-grid">
          <div>
            <h2 style={{ fontSize: 28, marginBottom: 14 }}>One ecosystem built around the semester cycle</h2>
            <p style={{ color: 'var(--ck-text-secondary)', marginBottom: 14 }}>
              Every academic term brings predictable spikes: lab gear for a 6-week module, graphing calculators for finals week, thesis binding before submission deadlines, and daily stationery or meals in between.
            </p>
            <p style={{ color: 'var(--ck-text-secondary)', marginBottom: 24 }}>
              By uniting student-friendly purchases, conflict-free daily equipment rentals, on-demand printing &amp; food services, and curated academic bundles under one verified campus roof, CampusKit cuts student spending and campus waste simultaneously.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/rent" className="ck-btn ck-btn--primary">
                Browse Rentals
              </Link>
              <Link to="/dashboard/student?tab=vendor" className="ck-btn ck-btn--outline">
                Become a Campus Vendor
              </Link>
            </div>
          </div>

          <div className="ck-hero-media">
            <ImageWithFallback
              src={GENERATED_IMAGES.rentalGear}
              alt="Graphing calculator, camera, and presentation projector"
              fallbackTitle="CampusKit Rental Gear"
            />
          </div>
        </div>
      </section>

      <section className="ck-section ck-section--tinted">
        <div className="ck-container">
          <div className="ck-grid-4">
            <div className="ck-step-card">
              <span className="ck-cat-icon" style={{ marginBottom: 12 }}><Repeat size={20} /></span>
              <h3 style={{ fontSize: 17, marginBottom: 6 }}>Circular Rentals</h3>
              <p className="ck-card-desc">Share high-cost calculators, cameras, and lab coats across cohorts instead of buying new.</p>
            </div>
            <div className="ck-step-card">
              <span className="ck-cat-icon" style={{ marginBottom: 12 }}><BookOpen size={20} /></span>
              <h3 style={{ fontSize: 17, marginBottom: 6 }}>Academic Bundles</h3>
              <p className="ck-card-desc">Pre-assembled survival, assignment, and presentation kits priced below retail.</p>
            </div>
            <div className="ck-step-card">
              <span className="ck-cat-icon" style={{ marginBottom: 12 }}><Store size={20} /></span>
              <h3 style={{ fontSize: 17, marginBottom: 6 }}>Approved Vendors</h3>
              <p className="ck-card-desc">Local campus shops and student entrepreneurs vetted directly by platform admins.</p>
            </div>
            <div className="ck-step-card">
              <span className="ck-cat-icon" style={{ marginBottom: 12 }}><ShieldCheck size={20} /></span>
              <h3 style={{ fontSize: 17, marginBottom: 6 }}>Fair Deposits</h3>
              <p className="ck-card-desc">Rental rates and refundable deposits are always separated and tracked transparently.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
