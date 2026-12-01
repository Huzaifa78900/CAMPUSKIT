import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck2, CheckCircle2, MapPin, ShieldCheck, Store } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase/config.js';
import { OperationType, handleFirestoreError } from '../../firebase/errors.js';
import {
  createRentalBookingAtomic,
  fetchBookedDatesForRental,
} from '../../firebase/firestore.js';
import { CATALOG_RENTALS } from '../../firebase/seedData.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import ImageWithFallback from '../../components/common/ImageWithFallback.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import {
  addDaysISO,
  diffDaysInclusive,
  formatCurrency,
  getDatesInRange,
  todayISO,
} from '../../utils/formatters.js';

export default function RentalDetailPage() {
  const { rentalId } = useParams();
  const navigate = useNavigate();
  const { firebaseUser, profile } = useAuth();
  const { addToast } = useToast();

  const [rental, setRental] = useState(null);
  const [isPreviewOnly, setIsPreviewOnly] = useState(false);
  const [bookedDates, setBookedDates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const minDate = todayISO();
  const [startDate, setStartDate] = useState(addDaysISO(minDate, 1));
  const [endDate, setEndDate] = useState(addDaysISO(minDate, 3));
  const [pickupNotes, setPickupNotes] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [rSnap, dates] = await Promise.all([
          getDoc(doc(db, 'rentals', rentalId)),
          fetchBookedDatesForRental(rentalId),
        ]);
        if (active) {
          if (rSnap.exists()) {
            setRental(rSnap.data());
            setIsPreviewOnly(false);
          } else {
            const fallback = CATALOG_RENTALS.find((r) => r.rentalId === rentalId) || null;
            setRental(fallback);
            setIsPreviewOnly(Boolean(fallback));
          }
          setBookedDates(dates || []);
          setLoading(false);
        }
      } catch (error) {
        if (active) {
          const fallback = CATALOG_RENTALS.find((r) => r.rentalId === rentalId) || null;
          if (fallback) {
            setRental(fallback);
            setIsPreviewOnly(true);
            setLoading(false);
            return;
          }
        }
        setLoading(false);
        handleFirestoreError(error, OperationType.GET, `rentals/${rentalId}`);
      }
    })();
    return () => {
      active = false;
    };
  }, [rentalId]);

  const requestedDates = useMemo(
    () => getDatesInRange(startDate, endDate),
    [startDate, endDate]
  );

  const conflictingDates = useMemo(() => {
    const bookedSet = new Set(bookedDates);
    return requestedDates.filter((d) => bookedSet.has(d));
  }, [bookedDates, requestedDates]);

  const rentalDays = diffDaysInclusive(startDate, endDate);
  const rentalCharges = rental ? Number((rentalDays * Number(rental.dailyPrice || 0)).toFixed(2)) : 0;
  const depositAmount = rental ? Number(rental.securityDeposit || 0) : 0;

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    setBookingError('');

    if (!firebaseUser) {
      navigate('/auth', { state: { from: `/rent/${rentalId}` } });
      return;
    }
    if (isPreviewOnly) {
      setBookingError(
        'Live rental reservations activate once the Admin signs in with Google (mhuzaifaawan789000@gmail.com) to publish the catalog to Firestore.'
      );
      return;
    }
    if (!rental?.availability) {
      setBookingError('This rental item is currently marked unavailable.');
      return;
    }
    if (rentalDays <= 0) {
      setBookingError('Return date must be on or after the start date.');
      return;
    }
    if (conflictingDates.length > 0) {
      setBookingError(`Already booked on: ${conflictingDates.join(', ')}. Please choose available dates.`);
      return;
    }

    setBookingLoading(true);
    try {
      const result = await createRentalBookingAtomic({
        rental,
        student: {
          uid: firebaseUser.uid,
          fullName: profile?.fullName || firebaseUser.displayName || 'Student',
          phone: profile?.phone || '',
        },
        startDate,
        endDate,
        pickupNotes,
      });
      setConfirmedBooking(result);
      setBookedDates((prev) => [...prev, ...requestedDates]);
      addToast(`Booking ${result.bookingId} confirmed!`);
    } catch (err) {
      setBookingError(err.message || 'Unable to complete booking.');
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="ck-container" style={{ padding: '48px 24px' }}>
        <div className="ck-skeleton" style={{ height: 420 }} />
      </div>
    );
  }

  if (!rental) {
    return (
      <div className="ck-container" style={{ padding: '64px 24px' }}>
        <EmptyState
          title="Rental item not found"
          description="This equipment listing may have been removed."
          action={<Link to="/rent" className="ck-btn ck-btn--primary">Back to Rentals</Link>}
        />
      </div>
    );
  }

  const images = rental.images?.length ? rental.images : [''];

  return (
    <div className="ck-container" style={{ paddingTop: 32, paddingBottom: 72 }}>
      <Link to="/rent" className="ck-btn ck-btn--ghost ck-btn--sm" style={{ marginBottom: 20 }}>
        <ArrowLeft size={16} />
        <span>Back to Rentals</span>
      </Link>

      <div className="ck-pdp-grid">
        <div>
          <div className="ck-pdp-gallery">
            <ImageWithFallback
              src={images[activeImageIdx]}
              alt={rental.name}
              fallbackTitle={rental.name}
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
                  <ImageWithFallback src={img} alt={`${rental.name} ${i + 1}`} />
                </button>
              ))}
            </div>
          )}

          <div className="ck-panel" style={{ marginTop: 24 }}>
            <h3 style={{ fontSize: 17, marginBottom: 12 }}>Equipment Details &amp; Rental Rules</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ color: 'var(--ck-text-secondary)' }}>Condition</span>
                <strong>{rental.condition || 'Excellent'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ color: 'var(--ck-text-secondary)' }}>Replacement Value</span>
                <strong className="tabular-nums">{formatCurrency(rental.replacementValue || 0)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ color: 'var(--ck-text-secondary)' }}>Vendor</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Store size={14} color="var(--ck-teal)" />
                  <strong>{rental.vendorName}</strong>
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ color: 'var(--ck-text-secondary)' }}>Pickup / Return Hub</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <MapPin size={14} color="var(--ck-teal)" />
                  <strong>{rental.pickupLocation || 'Main Campus Student Hub'}</strong>
                </span>
              </div>
              {rental.rules && (
                <div style={{ paddingTop: 10, borderTop: '1px solid var(--ck-border)', color: 'var(--ck-text-secondary)' }}>
                  <strong style={{ color: 'var(--ck-navy)' }}>Rules: </strong>
                  {rental.rules}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="ck-purchase-box">
          <div className="ck-meta-line">
            <span>{rental.category}</span>
            <span aria-hidden="true">·</span>
            <span>{rental.availability ? 'Open for Booking' : 'Currently Unavailable'}</span>
          </div>

          <h1 style={{ fontSize: 'clamp(1.6rem, 2.5vw, 2.1rem)' }}>{rental.name}</h1>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span className="ck-price" style={{ fontSize: 26 }}>{formatCurrency(rental.dailyPrice)}</span>
            <span style={{ color: 'var(--ck-text-secondary)' }}>/ day</span>
          </div>

          <p style={{ color: 'var(--ck-text-secondary)' }}>{rental.description}</p>

          {confirmedBooking ? (
            <div
              style={{
                padding: 20,
                borderRadius: 12,
                backgroundColor: 'var(--ck-success-bg)',
                border: '1px solid rgba(22, 163, 74, 0.25)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ck-success)', fontWeight: 700 }}>
                <CheckCircle2 size={20} />
                <span>Booking Confirmed!</span>
              </div>
              <div style={{ fontSize: 13.5 }}>
                Reference ID: <strong className="tabular-nums">{confirmedBooking.bookingId}</strong>
              </div>
              <div style={{ fontSize: 13.5 }}>
                Dates: <strong>{confirmedBooking.startDate}</strong> to <strong>{confirmedBooking.endDate}</strong> ({confirmedBooking.rentalDays} days)
              </div>
              <div style={{ fontSize: 13.5 }}>
                Rental Charges: <strong className="tabular-nums">{formatCurrency(confirmedBooking.rentalAmount)}</strong> · Refundable Deposit:{' '}
                <strong className="tabular-nums">{formatCurrency(confirmedBooking.depositAmount)}</strong>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
                <Link to="/dashboard/student?tab=rentals" className="ck-btn ck-btn--primary ck-btn--sm">
                  View in My Rentals
                </Link>
                <button
                  type="button"
                  className="ck-btn ck-btn--outline ck-btn--sm"
                  onClick={() => setConfirmedBooking(null)}
                >
                  Book Another Date
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConfirmBooking} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="ck-grid-2" style={{ gap: 12 }}>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="rent-start">Start Date</label>
                  <input
                    id="rent-start"
                    type="date"
                    className="ck-input"
                    min={minDate}
                    value={startDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStartDate(val);
                      if (endDate < val) setEndDate(val);
                    }}
                    required
                  />
                </div>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="rent-end">Return Date</label>
                  <input
                    id="rent-end"
                    type="date"
                    className="ck-input"
                    min={startDate || minDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              {bookedDates.length > 0 && (
                <div style={{ fontSize: 12.5, color: 'var(--ck-text-secondary)' }}>
                  Currently reserved dates: <span className="tabular-nums">{bookedDates.slice(0, 8).join(', ')}</span>
                  {bookedDates.length > 8 ? ` (+${bookedDates.length - 8} more)` : ''}
                </div>
              )}

              {conflictingDates.length > 0 && (
                <div
                  role="alert"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    backgroundColor: 'var(--ck-danger-bg)',
                    color: 'var(--ck-danger)',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  Conflict detected on: {conflictingDates.join(', ')}. Choose non-overlapping dates.
                </div>
              )}

              {bookingError && (
                <div
                  role="alert"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    backgroundColor: 'var(--ck-danger-bg)',
                    color: 'var(--ck-danger)',
                    fontSize: 13,
                  }}
                >
                  {bookingError}
                </div>
              )}

              <div className="ck-field">
                <label className="ck-label" htmlFor="rent-notes">Pickup Notes (Optional)</label>
                <input
                  id="rent-notes"
                  type="text"
                  className="ck-input"
                  placeholder="Preferred pickup time or size request..."
                  value={pickupNotes}
                  onChange={(e) => setPickupNotes(e.target.value)}
                />
              </div>

              <div className="ck-breakdown-box">
                <div className="ck-breakdown-row">
                  <span>Rental Duration</span>
                  <span className="tabular-nums">{rentalDays} {rentalDays === 1 ? 'day' : 'days'}</span>
                </div>
                <div className="ck-breakdown-row">
                  <span>Rental Charges ({formatCurrency(rental.dailyPrice)} × {rentalDays})</span>
                  <span className="tabular-nums">{formatCurrency(rentalCharges)}</span>
                </div>
                <div className="ck-breakdown-row">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <ShieldCheck size={14} color="var(--ck-teal)" />
                    <span>Refundable Security Deposit</span>
                  </span>
                  <span className="tabular-nums">{formatCurrency(depositAmount)}</span>
                </div>
                <div className="ck-breakdown-row ck-breakdown-row--total">
                  <span>Total Due at Handover</span>
                  <span className="tabular-nums">{formatCurrency(rentalCharges + depositAmount)}</span>
                </div>
              </div>

              <button
                type="submit"
                className="ck-btn ck-btn--primary ck-btn--lg ck-btn--full"
                disabled={bookingLoading || !rental.availability || conflictingDates.length > 0 || rentalDays <= 0}
              >
                <CalendarCheck2 size={17} />
                <span>
                  {bookingLoading
                    ? 'Reserving...'
                    : firebaseUser
                    ? 'Confirm Rental Booking'
                    : 'Sign In to Book Rental'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
