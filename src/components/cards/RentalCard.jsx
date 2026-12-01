import { Link } from 'react-router-dom';
import { Calendar, Star } from 'lucide-react';
import ImageWithFallback from '../common/ImageWithFallback.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export default function RentalCard({ rental }) {
  return (
    <article className="ck-card ck-card--interactive">
      <Link to={`/rent/${rental.rentalId}`} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div className="ck-card-media">
          <ImageWithFallback
            src={rental.images?.[0]}
            alt={rental.name}
            fallbackTitle={rental.name}
          />
        </div>
        <div className="ck-card-body" style={{ flex: 1 }}>
          <div className="ck-meta-line">
            <span>{rental.category}</span>
            <span aria-hidden="true">·</span>
            <span>{rental.availability ? 'Available' : 'Unavailable'}</span>
            <span aria-hidden="true">·</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <Star size={12} fill="var(--ck-yellow)" color="var(--ck-orange)" />
              <span className="tabular-nums">{Number(rental.rating || 4.8).toFixed(1)}</span>
            </span>
          </div>
          <h3 className="ck-card-title">{rental.name}</h3>
          <p className="ck-card-desc">
            Refundable deposit: <strong className="tabular-nums">{formatCurrency(rental.securityDeposit)}</strong>
          </p>
          <div className="ck-card-footer">
            <div>
              <span className="ck-price">{formatCurrency(rental.dailyPrice)}</span>
              <span style={{ fontSize: 12.5, color: 'var(--ck-text-secondary)', marginLeft: 4 }}>/ day</span>
            </div>
            <span className="ck-btn ck-btn--navy ck-btn--sm">
              <Calendar size={14} />
              <span>View Details</span>
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
