import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Camera,
  Coffee,
  Cpu,
  Database,
  Layers,
  Package,
  Printer,
  ShieldCheck,
  Tag,
  Truck,
} from 'lucide-react';
import { subscribeCollection, subscribeNewsletter } from '../../firebase/firestore.js';
import {
  CATALOG_BUNDLES,
  CATALOG_PRODUCTS,
  CATALOG_PROMOTIONS,
  CATALOG_RENTALS,
  CATALOG_SERVICES,
  GENERATED_IMAGES,
  seedCampusKitCatalog,
} from '../../firebase/seedData.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import ProductCard from '../../components/cards/ProductCard.jsx';
import RentalCard from '../../components/cards/RentalCard.jsx';
import BundleCard from '../../components/cards/BundleCard.jsx';
import ImageWithFallback from '../../components/common/ImageWithFallback.jsx';
import { CardGridSkeleton } from '../../components/common/Skeleton.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';

const QUICK_CATEGORIES = [
  { name: 'Stationery', desc: 'Grid notebooks, gel pens & drafting tools', icon: BookOpen, to: '/buy?cat=Stationery', source: 'product', match: 'Stationery' },
  { name: 'Calculators & Gear', desc: 'TI-84, scientific & financial calculators', icon: Calculator, to: '/rent?cat=Calculators', source: 'rental', match: 'Calculators' },
  { name: 'Electronics', desc: 'USB-C hubs, GaN chargers & study lamps', icon: Cpu, to: '/buy?cat=Electronics', source: 'product', match: 'Electronics' },
  { name: 'Printing & Binding', desc: 'Upload PDFs for same-day library pickup', icon: Printer, to: '/services', source: 'academicService' },
  { name: 'Campus Food', desc: 'Tikka bowls, zinger combos, chai & pasta', icon: Coffee, to: '/services?tab=food', source: 'foodService' },
  { name: 'Study Bundles', desc: 'Curated semester, exam & hostel packs', icon: Layers, to: '/bundles', source: 'bundle' },
  { name: 'Cameras & Media', desc: 'Mirrorless kits, gimbals & podcast mics', icon: Camera, to: '/rent?cat=Cameras', source: 'rental', match: 'Cameras' },
  { name: 'Project Supplies', desc: 'Foam boards, ESP32 IoT & studio art kits', icon: Package, to: '/buy?cat=Project+Supplies', source: 'product', match: 'Project Supplies' },
  { name: 'Food & Snacks', desc: 'Almonds, trail mix, coffee & energy bars', icon: Coffee, to: '/buy?cat=Food+and+Snacks', source: 'product', match: 'Food and Snacks' },
  { name: 'Academic Essentials', desc: 'Flashcards, lab books & study planners', icon: BookOpen, to: '/buy?cat=Academic+Essentials', source: 'product', match: 'Academic Essentials' },
  { name: 'Daily Essentials', desc: 'Laptop sleeves, flasks & hostel organizers', icon: Package, to: '/buy?cat=Daily+Essentials', source: 'product', match: 'Daily Essentials' },
  { name: 'Lab & Presentation', desc: 'Lab coats, projectors, blazers & stands', icon: Cpu, to: '/rent', source: 'allRentals' },
];

export default function HomePage() {
  const { isAdmin, firebaseUser } = useAuth();
  const { addToast } = useToast();

  const [products, setProducts] = useState([]);
  const [rentals, setRentals] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [services, setServices] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    const unsubProducts = subscribeCollection('products', [], (list) => {
      setProducts(list);
      setLoading(false);
    });
    const unsubRentals = subscribeCollection('rentals', [], (list) => setRentals(list));
    const unsubBundles = subscribeCollection('bundles', [], (list) => setBundles(list));
    const unsubServices = subscribeCollection('services', [], (list) => setServices(list));
    const unsubPromotions = subscribeCollection('promotions', [], (list) => setPromotions(list));

    return () => {
      unsubProducts();
      unsubRentals();
      unsubBundles();
      unsubServices();
      unsubPromotions();
    };
  }, []);

  const handleSeed = async () => {
    if (!firebaseUser) return;
    setSeeding(true);
    try {
      await seedCampusKitCatalog(firebaseUser);
      addToast('Demo catalog populated into Firestore');
    } catch (err) {
      addToast(err.message || 'Failed to seed catalog', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleNewsletter = async (e) => {
    e.preventDefault();
    if (!newsletterEmail.includes('@')) {
      addToast('Please enter a valid email address', 'error');
      return;
    }
    setSubscribing(true);
    try {
      await subscribeNewsletter(newsletterEmail);
      addToast('Subscribed to CampusKit student updates');
      setNewsletterEmail('');
    } catch (err) {
      addToast(err.message || 'Subscription failed', 'error');
    } finally {
      setSubscribing(false);
    }
  };

  const activeProducts = products.length > 0 ? products : CATALOG_PRODUCTS;
  const activeRentals = rentals.length > 0 ? rentals : CATALOG_RENTALS;
  const activeBundles = bundles.length > 0 ? bundles : CATALOG_BUNDLES;
  const activeServices = services.length > 0 ? services : CATALOG_SERVICES;
  const activePromotions = promotions.length > 0 ? promotions : CATALOG_PROMOTIONS;
  const needsFirestoreSync =
    !loading &&
    (products.length < 30 || rentals.length < 35 || bundles.length < 5 || services.length < 14);

  const getCategoryCountLabel = (cat) => {
    if (cat.source === 'product') {
      const count = activeProducts.filter((p) => p.category === cat.match).length;
      return `${count} items`;
    }
    if (cat.source === 'rental') {
      const count = activeRentals.filter((r) => r.category === cat.match).length;
      return `${count} rentals`;
    }
    if (cat.source === 'bundle') return `${activeBundles.filter((b) => b.active !== false).length} bundles`;
    if (cat.source === 'foodService') return `${activeServices.filter((s) => s.category === 'Food Ordering').length} menu items`;
    if (cat.source === 'academicService') return `${activeServices.filter((s) => s.category !== 'Food Ordering').length} services`;
    if (cat.source === 'allRentals') return `${activeRentals.length} rentals`;
    return '';
  };

  // Pick one item per distinct category first so Home previews showcase variety across categories
  const diverseProducts = (() => {
    const seen = new Set();
    const picked = [];
    for (const p of activeProducts) {
      if (!seen.has(p.category)) {
        seen.add(p.category);
        picked.push(p);
      }
    }
    for (const p of activeProducts) {
      if (picked.length >= 6) break;
      if (!picked.includes(p)) picked.push(p);
    }
    return picked.slice(0, 6);
  })();

  const diverseRentals = (() => {
    const seen = new Set();
    const picked = [];
    for (const r of activeRentals) {
      if (!seen.has(r.category)) {
        seen.add(r.category);
        picked.push(r);
      }
    }
    for (const r of activeRentals) {
      if (picked.length >= 6) break;
      if (!picked.includes(r)) picked.push(r);
    }
    return picked.slice(0, 6);
  })();

  return (
    <div>
      {/* 1. HERO SECTION */}
      <section className="ck-hero">
        <div className="ck-container ck-hero-grid">
          <div>
            <div className="ck-hero-kicker">Buy Less. Rent More. Study Better.</div>
            <h1 className="ck-hero-title">Everything You Need for University, All in One Place.</h1>
            <p className="ck-hero-sub">
              Buy what you need. Rent what you don&apos;t. Order everything else—from exam-approved calculators and thesis binding to daily study fuel.
            </p>
            <div className="ck-hero-actions">
              <Link to="/buy" className="ck-btn ck-btn--primary ck-btn--lg">
                <span>Explore Products</span>
                <ArrowRight size={17} />
              </Link>
              <Link to="/rent" className="ck-btn ck-btn--outline ck-btn--lg">
                <span>Explore Rentals</span>
              </Link>
            </div>

            {isAdmin && needsFirestoreSync && (
              <div
                style={{
                  marginTop: 20,
                  padding: '12px 16px',
                  borderRadius: 10,
                  backgroundColor: 'var(--ck-white)',
                  border: '1px solid var(--ck-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                  {products.length === 0
                    ? 'Admin: Sync the full catalog (5+ items per category) to Firestore.'
                    : 'Admin: Sync missing sample categories into Firestore.'}
                </span>
                <button
                  type="button"
                  className="ck-btn ck-btn--navy ck-btn--sm"
                  onClick={handleSeed}
                  disabled={seeding}
                >
                  <Database size={14} />
                  <span>{seeding ? 'Syncing Catalog...' : 'Sync Catalog to Firestore'}</span>
                </button>
              </div>
            )}

            {!isAdmin && !loading && products.length === 0 && (
              <div
                style={{
                  marginTop: 20,
                  padding: '12px 16px',
                  borderRadius: 10,
                  backgroundColor: 'var(--ck-white)',
                  border: '1px solid var(--ck-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 13, color: 'var(--ck-text-secondary)' }}>
                  Showing starter catalog preview. Admin Google Sign-In (<strong style={{ color: 'var(--ck-navy)' }}>mhuzaifaawan789000@gmail.com</strong>) saves all items permanently to Firestore.
                </span>
                <Link to="/auth" className="ck-btn ck-btn--outline ck-btn--sm">
                  Admin Sign In
                </Link>
              </div>
            )}

            <div className="ck-hero-metrics">
              <div>
                <div className="ck-hero-metric-val">Up to 70%</div>
                <div className="ck-hero-metric-label">Saved by renting gear</div>
              </div>
              <div>
                <div className="ck-hero-metric-val">Same-Day</div>
                <div className="ck-hero-metric-label">Student Union pickup</div>
              </div>
              <div>
                <div className="ck-hero-metric-val">100%</div>
                <div className="ck-hero-metric-label">Refundable rental deposits</div>
              </div>
            </div>
          </div>

          <div className="ck-hero-media">
            <ImageWithFallback
              src={GENERATED_IMAGES.hero}
              alt="University student workspace with laptop, notebook, calculator, and backpack"
              fallbackTitle="CampusKit Student Essentials"
            />
          </div>
        </div>
      </section>

      {/* 2. BROWSE BY CATEGORIES */}
      <section className="ck-section">
        <div className="ck-container">
          <div className="ck-section-header">
            <div>
              <div className="ck-section-kicker">Campus Directory</div>
              <h2 className="ck-section-title">Browse by Categories</h2>
            </div>
            <Link to="/buy" className="ck-btn ck-btn--outline ck-btn--sm">
              Full Catalog
            </Link>
          </div>
          <div className="ck-grid-4">
            {QUICK_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const countText = getCategoryCountLabel(cat);
              return (
                <Link key={cat.name} to={cat.to} className="ck-cat-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span className="ck-cat-icon">
                      <Icon size={20} />
                    </span>
                    {!loading && countText && (
                      <span
                        className="tabular-nums"
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          padding: '3px 9px',
                          borderRadius: 999,
                          backgroundColor: 'var(--ck-light-teal-soft)',
                          color: 'var(--ck-teal)',
                        }}
                      >
                        {countText}
                      </span>
                    )}
                  </div>
                  <h3 style={{ fontSize: 16 }}>{cat.name}</h3>
                  <p style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>{cat.desc}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. POPULAR PRODUCTS */}
      <section className="ck-section ck-section--tinted">
        <div className="ck-container">
          <div className="ck-section-header">
            <div>
              <div className="ck-section-kicker">Buy Essentials</div>
              <h2 className="ck-section-title">Popular Student Products</h2>
              <p className="ck-section-subtitle">
                Everyday stationery, snacks, electronics, and project supplies stocked by approved campus vendors.
              </p>
            </div>
            <Link to="/buy" className="ck-btn ck-btn--primary ck-btn--sm">
              View All Products
            </Link>
          </div>

          {loading ? (
            <CardGridSkeleton count={3} />
          ) : diverseProducts.length === 0 ? (
            <EmptyState
              title="No products published yet"
              description="Approved vendors and admins can publish products directly to Firestore."
              action={
                isAdmin && (
                  <button type="button" className="ck-btn ck-btn--primary" onClick={handleSeed} disabled={seeding}>
                    {seeding ? 'Populating...' : 'Populate Initial Catalog'}
                  </button>
                )
              }
            />
          ) : (
            <div className="ck-grid-3">
              {diverseProducts.map((product) => (
                <ProductCard key={product.productId} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. FEATURED RENTALS */}
      <section className="ck-section">
        <div className="ck-container">
          <div className="ck-section-header">
            <div>
              <div className="ck-section-kicker">Buy Less. Rent More.</div>
              <h2 className="ck-section-title">Featured Equipment Rentals</h2>
              <p className="ck-section-subtitle">
                Reserve graphing calculators, DSLR kits, lab coats, and projectors only for the exact days you need them.
              </p>
            </div>
            <Link to="/rent" className="ck-btn ck-btn--navy ck-btn--sm">
              Explore All Rentals
            </Link>
          </div>

          {loading ? (
            <CardGridSkeleton count={3} />
          ) : diverseRentals.length === 0 ? (
            <EmptyState
              title="No rental equipment listed yet"
              description="Check back soon for calculators, cameras, and lab gear."
            />
          ) : (
            <div className="ck-grid-3">
              {diverseRentals.map((rental) => (
                <RentalCard key={rental.rentalId} rental={rental} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. OUR SERVICES */}
      <section className="ck-section ck-section--tinted">
        <div className="ck-container">
          <div className="ck-section-header">
            <div>
              <div className="ck-section-kicker">On-Demand Services</div>
              <h2 className="ck-section-title">Campus Printing, Binding &amp; Food</h2>
            </div>
            <Link to="/services" className="ck-btn ck-btn--primary ck-btn--sm">
              Order a Service
            </Link>
          </div>

          <div className="ck-grid-2">
            <div className="ck-card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="ck-card-media" style={{ aspectRatio: '16 / 9' }}>
                <ImageWithFallback
                  src={GENERATED_IMAGES.printing}
                  alt="Spiral bound academic reports and campus laser printing"
                  fallbackTitle="Printing & Binding"
                />
              </div>
              <div className="ck-card-body">
                <div className="ck-meta-line">
                  <span>Printing</span>
                  <span aria-hidden="true">·</span>
                  <span>Photocopying</span>
                  <span aria-hidden="true">·</span>
                  <span>Binding</span>
                </div>
                <h3 style={{ fontSize: 20 }}>Document Printing &amp; Thesis Binding</h3>
                <p className="ck-card-desc">
                  Upload your PDF or DOCX directly, choose black &amp; white or color, single or double-sided, spiral or thermal binding, and see an instant price estimate before checkout.
                </p>
                <div style={{ marginTop: 8 }}>
                  <Link to="/services" className="ck-btn ck-btn--primary ck-btn--sm">
                    Upload &amp; Print Document
                  </Link>
                </div>
              </div>
            </div>

            <div className="ck-card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="ck-card-media" style={{ aspectRatio: '16 / 9' }}>
                <ImageWithFallback
                  src={GENERATED_IMAGES.food}
                  alt="Fresh campus kitchen lunch bowl, toastie, and iced green tea"
                  fallbackTitle="Campus Food Ordering"
                />
              </div>
              <div className="ck-card-body">
                <div className="ck-meta-line">
                  <span>Food Ordering</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeServices.filter((s) => s.category === 'Food Ordering').length} Menu Items Live</span>
                </div>
                <h3 style={{ fontSize: 20 }}>Partner Campus Kitchen Ordering</h3>
                <p className="ck-card-desc">
                  Skip the student union queue. Order fresh chicken tikka bowls, zinger combos, sourdough toasties, karak chai, and cold brew for quick pickup.
                </p>
                <div style={{ marginTop: 8 }}>
                  <Link to="/services?tab=food" className="ck-btn ck-btn--navy ck-btn--sm">
                    Browse Food Menu
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. STUDENT BUNDLES */}
      <section className="ck-section">
        <div className="ck-container">
          <div className="ck-section-header">
            <div>
              <div className="ck-section-kicker">Curated Packages</div>
              <h2 className="ck-section-title">Ready-Made Student Bundles</h2>
              <p className="ck-section-subtitle">
                Save up to 30% with curated Exam Survival, Assignment, Project, and Presentation kits.
              </p>
            </div>
            <Link to="/bundles" className="ck-btn ck-btn--outline ck-btn--sm">
              Compare All Bundles
            </Link>
          </div>

          {activeBundles.length === 0 ? (
            <EmptyState title="Bundles loading or not yet created" description="Admin can manage academic bundles from the Admin Dashboard." />
          ) : (
            <div className="ck-grid-2">
              {activeBundles.filter((b) => b.active !== false).slice(0, 4).map((bundle) => (
                <BundleCard key={bundle.bundleId} bundle={bundle} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7 & 8. HOW IT WORKS + WHY CAMPUSKIT */}
      <section className="ck-section ck-section--tinted">
        <div className="ck-container">
          <div className="ck-section-header">
            <div>
              <div className="ck-section-kicker">Built for Campus Life</div>
              <h2 className="ck-section-title">How CampusKit Works</h2>
            </div>
          </div>
          <div className="ck-grid-3" style={{ marginBottom: 48 }}>
            <div className="ck-step-card">
              <div className="ck-step-num">01. Choose Buy, Rent, or Service</div>
              <h3 style={{ fontSize: 18, marginBottom: 8 }}>Pick what fits your semester</h3>
              <p className="ck-card-desc">
                Purchase everyday stationery and bundles, or rent expensive calculators and cameras only for the exact dates of your exam or project.
              </p>
            </div>
            <div className="ck-step-card">
              <div className="ck-step-num">02. Book Dates or Checkout</div>
              <h3 style={{ fontSize: 18, marginBottom: 8 }}>Conflict-free scheduling</h3>
              <p className="ck-card-desc">
                Real-time date checks prevent double bookings. Pay smoothly via Cash on Pickup, Cash on Delivery, or Manual Confirmation.
              </p>
            </div>
            <div className="ck-step-card">
              <div className="ck-step-num">03. Track &amp; Return with Ease</div>
              <h3 style={{ fontSize: 18, marginBottom: 8 }}>Live dashboard notifications</h3>
              <p className="ck-card-desc">
                Follow order prep stages and rental approvals from your Student Dashboard, and receive your security deposit back upon return.
              </p>
            </div>
          </div>

          <div className="ck-grid-3">
            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <span className="ck-cat-icon"><ShieldCheck size={20} /></span>
              <div>
                <h3 style={{ fontSize: 16, marginBottom: 4 }}>Transparent Deposits</h3>
                <p className="ck-card-desc">Rental charges and refundable security deposits are always itemized separately.</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <span className="ck-cat-icon"><Truck size={20} /></span>
              <div>
                <h3 style={{ fontSize: 16, marginBottom: 4 }}>Campus Pickup &amp; Dorm Delivery</h3>
                <p className="ck-card-desc">Collect from Student Union booths or schedule delivery right to your campus hall.</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <span className="ck-cat-icon"><Tag size={20} /></span>
              <div>
                <h3 style={{ fontSize: 16, marginBottom: 4 }}>Verified Student Vendors</h3>
                <p className="ck-card-desc">Every vendor store is manually reviewed and approved by CampusKit administrators.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. SPECIAL STUDENT OFFERS */}
      {activePromotions.filter((p) => p.active).length > 0 && (
        <section className="ck-section">
          <div className="ck-container">
            <div className="ck-section-header">
              <div>
                <div className="ck-section-kicker">Student Savings</div>
                <h2 className="ck-section-title">Active Student Offers</h2>
              </div>
            </div>
            <div className="ck-grid-2">
              {activePromotions.filter((p) => p.active).map((promo) => (
                <div
                  key={promo.promoId}
                  className="ck-card"
                  style={{
                    padding: 24,
                    backgroundColor: 'var(--ck-light-teal-soft)',
                    borderColor: 'var(--ck-light-teal)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 20,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div className="ck-meta-line" style={{ color: 'var(--ck-teal)', fontWeight: 700 }}>
                      <span>{promo.discountPercent}% Student Discount</span>
                      <span aria-hidden="true">·</span>
                      <span>Code: {promo.code}</span>
                    </div>
                    <h3 style={{ fontSize: 19, marginTop: 6 }}>{promo.title}</h3>
                    <p className="ck-card-desc" style={{ marginTop: 4 }}>{promo.description}</p>
                  </div>
                  <Link to="/checkout" className="ck-btn ck-btn--primary ck-btn--sm">
                    Use at Checkout
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 10. TESTIMONIALS */}
      <section className="ck-section ck-section--tinted">
        <div className="ck-container">
          <div className="ck-section-header">
            <div>
              <div className="ck-section-kicker">Student Voices</div>
              <h2 className="ck-section-title">Trusted Across Campus</h2>
            </div>
          </div>
          <div className="ck-grid-3">
            <div className="ck-step-card">
              <p className="ck-card-desc" style={{ color: 'var(--ck-navy)', marginBottom: 14 }}>
                &ldquo;Renting a TI-84 Plus CE for my two-week Calculus finals saved me PKR 22,000 compared to buying a brand-new calculator I&apos;d only use once.&rdquo;
              </p>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Maya Patel</div>
              <div style={{ fontSize: 12.5, color: 'var(--ck-text-secondary)' }}>B.S. Mechanical Engineering, Junior</div>
            </div>
            <div className="ck-step-card">
              <p className="ck-card-desc" style={{ color: 'var(--ck-navy)', marginBottom: 14 }}>
                &ldquo;Uploaded my 64-page capstone thesis PDF at 9 AM, chose spiral binding, and picked it up cleanly bound at the Student Union before noon.&rdquo;
              </p>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Daniel Okafor</div>
              <div style={{ fontSize: 12.5, color: 'var(--ck-text-secondary)' }}>M.Arch Urban Design, Graduate</div>
            </div>
            <div className="ck-step-card">
              <p className="ck-card-desc" style={{ color: 'var(--ck-navy)', marginBottom: 14 }}>
                &ldquo;The Exam Survival Kit plus grain bowl delivery kept our study group stocked through finals week without leaving the library.&rdquo;
              </p>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Hannah Kim</div>
              <div style={{ fontSize: 12.5, color: 'var(--ck-text-secondary)' }}>B.A. Economics, Sophomore</div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. NEWSLETTER */}
      <section className="ck-section">
        <div className="ck-container">
          <div className="ck-newsletter-box">
            <div style={{ maxWidth: 480 }}>
              <h2>Get semester drops &amp; student promo codes</h2>
              <p style={{ color: 'rgba(255,255,255,0.78)', fontSize: 14.5 }}>
                Receive early access to exam survival kits, newly added lab equipment rentals, and campus vendor discounts.
              </p>
            </div>
            <form className="ck-newsletter-form" onSubmit={handleNewsletter}>
              <input
                type="email"
                placeholder="you@university.edu"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                required
              />
              <button type="submit" className="ck-btn ck-btn--primary" disabled={subscribing}>
                {subscribing ? 'Joining...' : 'Subscribe'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
