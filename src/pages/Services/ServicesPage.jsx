import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Coffee, FileText, Printer, ShoppingBag, Upload } from 'lucide-react';
import { createOrder, subscribeCollection } from '../../firebase/firestore.js';
import { CATALOG_SERVICES } from '../../firebase/seedData.js';
import { uploadFileToStorage } from '../../firebase/storage.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import ImageWithFallback from '../../components/common/ImageWithFallback.jsx';
import { CardGridSkeleton } from '../../components/common/Skeleton.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export default function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'food' ? 'food' : 'printing';
  const [activeTab, setActiveTab] = useState(initialTab);

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  // Printing & Binding order form state
  const [serviceKind, setServiceKind] = useState('Printing');
  const [docFile, setDocFile] = useState(null);
  const [pages, setPages] = useState(20);
  const [copies, setCopies] = useState(1);
  const [colorMode, setColorMode] = useState('bw'); // 'bw' | 'color'
  const [sided, setSided] = useState('double'); // 'single' | 'double'
  const [bindingType, setBindingType] = useState('none'); // 'none' | 'spiral' | 'thermal' | 'stapled'
  const [instructions, setInstructions] = useState('');
  const [pickupLocation, setPickupLocation] = useState('Central Library West Wing');
  const [paymentMethod, setPaymentMethod] = useState('Cash on Pickup');
  const [submitting, setSubmitting] = useState(false);
  const [createdPrintOrderId, setCreatedPrintOrderId] = useState('');

  const { firebaseUser, profile } = useAuth();
  const { addToCart, setCartOpen } = useCart();
  const { addToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    const unsub = subscribeCollection('services', [], (list) => {
      setServices(list);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (searchParams.get('tab') === 'food') setActiveTab('food');
  }, [searchParams]);

  const activeServices = services.length > 0 ? services : CATALOG_SERVICES;

  const foodItems = useMemo(
    () => activeServices.filter((s) => s.category === 'Food Ordering'),
    [activeServices]
  );

  const academicServices = useMemo(
    () => activeServices.filter((s) => s.category !== 'Food Ordering'),
    [activeServices]
  );

  const printEstimate = useMemo(() => {
    const perPage = colorMode === 'color' ? 45 : serviceKind === 'Photocopying' ? 10 : 15;
    const duplexDiscount = sided === 'double' ? 0.9 : 1;
    const bindingFee =
      bindingType === 'spiral'
        ? 350
        : bindingType === 'thermal'
        ? 550
        : bindingType === 'stapled'
        ? 80
        : 0;
    const printCost = Number(pages) * Number(copies) * perPage * duplexDiscount;
    const totalBinding = bindingFee * Number(copies);
    return Math.round(printCost + totalBinding);
  }, [pages, copies, colorMode, sided, bindingType, serviceKind]);

  const handlePlacePrintOrder = async (e) => {
    e.preventDefault();
    if (!firebaseUser) {
      navigate('/auth', { state: { from: '/services' } });
      return;
    }
    if (!docFile) {
      addToast('Please select a document file (PDF, DOCX, or image) to print', 'error');
      return;
    }

    setSubmitting(true);
    try {
      let fileUrl = '';
      let storagePath = '';
      try {
        const uploaded = await uploadFileToStorage(docFile, `print_jobs/${firebaseUser.uid}`);
        fileUrl = uploaded.url;
        storagePath = uploaded.storagePath;
      } catch {
        // Fallback metadata if Firebase Storage rules are not yet configured in console
        storagePath = `pending_upload/${docFile.name}`;
      }

      const printServiceVendor = academicServices[0];
      const orderId = await createOrder({
        studentId: firebaseUser.uid,
        orderType: 'printing',
        items: [
          {
            id: `print_${Date.now()}`,
            type: 'printing',
            name: `${serviceKind}: ${docFile.name} (${copies}x ${pages}p, ${colorMode === 'color' ? 'Color' : 'B&W'})`,
            price: printEstimate,
            quantity: 1,
            ownerUid: printServiceVendor?.ownerUid || '',
            vendorId: printServiceVendor?.vendorId || 'vnd_commons_cafe',
          },
        ],
        subtotal: printEstimate,
        deliveryFee: 0,
        discount: 0,
        total: printEstimate,
        paymentMethod,
        deliveryInformation: {
          fullName: profile?.fullName || firebaseUser.displayName || 'Student',
          phone: profile?.phone || 'On file',
          university: profile?.university || 'Campus',
          fulfillmentType: 'Pickup',
          address: pickupLocation,
          notes: instructions,
        },
        printDetails: {
          serviceKind,
          fileName: docFile.name,
          fileUrl,
          storagePath,
          pages: Number(pages),
          copies: Number(copies),
          colorMode,
          sided,
          bindingType,
          instructions,
        },
      });

      setCreatedPrintOrderId(orderId);
      setDocFile(null);
      setInstructions('');
      addToast(`Printing order ${orderId} submitted!`);
    } catch (err) {
      addToast(err.message || 'Could not submit printing order', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddFood = (item) => {
    if (!item.availability) return;
    addToCart({
      id: item.serviceId,
      type: 'food',
      name: item.name,
      price: item.price,
      image: item.image || '',
      vendorId: item.vendorId,
      ownerUid: item.ownerUid,
      vendorName: item.vendorName,
    });
    addToast(`Added "${item.name}" to cart`);
    setCartOpen(true);
  };

  return (
    <div>
      <section className="ck-page-banner">
        <div className="ck-container">
          <div className="ck-section-kicker">CampusKit Services</div>
          <h1 className="ck-section-title">Printing, Binding &amp; Campus Food</h1>
          <p className="ck-section-subtitle">
            Upload documents for rapid printing and spiral binding, or order fresh meals from verified campus kitchens.
          </p>

          <div className="ck-tabs" style={{ marginTop: 20 }}>
            <button
              type="button"
              className={`ck-tab ${activeTab === 'printing' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('printing');
                setSearchParams({ tab: 'printing' });
              }}
            >
              Printing, Photocopy &amp; Binding
            </button>
            <button
              type="button"
              className={`ck-tab ${activeTab === 'food' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('food');
                setSearchParams({ tab: 'food' });
              }}
            >
              Food Ordering
            </button>
          </div>
        </div>
      </section>

      <section className="ck-section" style={{ paddingTop: 36 }}>
        <div className="ck-container">
          {activeTab === 'printing' ? (
            <>
              <div className="ck-checkout-grid">
                <form
                  className="ck-panel"
                  onSubmit={handlePlacePrintOrder}
                  style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Printer size={20} color="var(--ck-teal)" />
                    <h2 style={{ fontSize: 20 }}>Submit Document for Printing &amp; Binding</h2>
                  </div>

                  {createdPrintOrderId && (
                    <div
                      style={{
                        padding: 16,
                        borderRadius: 10,
                        backgroundColor: 'var(--ck-success-bg)',
                        border: '1px solid rgba(22,163,74,0.25)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ck-success)', fontWeight: 700 }}>
                        <CheckCircle2 size={18} />
                        <span>Print Order Submitted — ID: {createdPrintOrderId}</span>
                      </div>
                      <Link to="/dashboard/student?tab=orders" className="ck-btn ck-btn--primary ck-btn--sm" style={{ alignSelf: 'flex-start' }}>
                        Track in My Orders
                      </Link>
                    </div>
                  )}

                  <div className="ck-grid-2" style={{ gap: 14 }}>
                    <div className="ck-field">
                      <label className="ck-label" htmlFor="pr-kind">Service Type</label>
                      <select
                        id="pr-kind"
                        className="ck-select"
                        value={serviceKind}
                        onChange={(e) => setServiceKind(e.target.value)}
                      >
                        <option value="Printing">Document Printing</option>
                        <option value="Photocopying">Coursepack Photocopying</option>
                        <option value="Binding">Thesis / Report Binding</option>
                        <option value="Academic Services">Academic Formatting &amp; Print</option>
                      </select>
                    </div>

                    <div className="ck-field">
                      <label className="ck-label" htmlFor="pr-pickup">Pickup Hub</label>
                      <select
                        id="pr-pickup"
                        className="ck-select"
                        value={pickupLocation}
                        onChange={(e) => setPickupLocation(e.target.value)}
                      >
                        <option value="Central Library West Wing">Central Library West Wing</option>
                        <option value="Student Union Ground Floor">Student Union Ground Floor</option>
                        <option value="Engineering Annex Desk">Engineering Annex Desk</option>
                      </select>
                    </div>
                  </div>

                  <div className="ck-field">
                    <label className="ck-label" htmlFor="pr-file">Upload Document (PDF, DOCX, PPTX, PNG)</label>
                    <label
                      htmlFor="pr-file"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '14px 16px',
                        border: '1.5px dashed var(--ck-border-strong)',
                        borderRadius: 'var(--radius-md)',
                        cursor: 'pointer',
                        backgroundColor: 'var(--ck-canvas)',
                      }}
                    >
                      <Upload size={18} color="var(--ck-teal)" />
                      <span style={{ fontSize: 14, fontWeight: 500 }}>
                        {docFile ? `${docFile.name} (${Math.round(docFile.size / 1024)} KB)` : 'Select document file from your device'}
                      </span>
                    </label>
                    <input
                      id="pr-file"
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg"
                      style={{ display: 'none' }}
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    />
                  </div>

                  <div className="ck-grid-2" style={{ gap: 14 }}>
                    <div className="ck-field">
                      <label className="ck-label" htmlFor="pr-pages">Estimated Page Count</label>
                      <input
                        id="pr-pages"
                        type="number"
                        min={1}
                        max={1000}
                        className="ck-input"
                        value={pages}
                        onChange={(e) => setPages(Math.max(1, Number(e.target.value)))}
                        required
                      />
                    </div>
                    <div className="ck-field">
                      <label className="ck-label" htmlFor="pr-copies">Number of Copies</label>
                      <input
                        id="pr-copies"
                        type="number"
                        min={1}
                        max={100}
                        className="ck-input"
                        value={copies}
                        onChange={(e) => setCopies(Math.max(1, Number(e.target.value)))}
                        required
                      />
                    </div>
                  </div>

                  <div className="ck-grid-3" style={{ gap: 12 }}>
                    <div className="ck-field">
                      <label className="ck-label" htmlFor="pr-color">Color Mode</label>
                      <select
                        id="pr-color"
                        className="ck-select"
                        value={colorMode}
                        onChange={(e) => setColorMode(e.target.value)}
                      >
                        <option value="bw">Black &amp; White (PKR 15/p)</option>
                        <option value="color">Full Color (PKR 45/p)</option>
                      </select>
                    </div>

                    <div className="ck-field">
                      <label className="ck-label" htmlFor="pr-sided">Print Sides</label>
                      <select
                        id="pr-sided"
                        className="ck-select"
                        value={sided}
                        onChange={(e) => setSided(e.target.value)}
                      >
                        <option value="double">Double-Sided (10% off)</option>
                        <option value="single">Single-Sided</option>
                      </select>
                    </div>

                    <div className="ck-field">
                      <label className="ck-label" htmlFor="pr-bind">Binding Type</label>
                      <select
                        id="pr-bind"
                        className="ck-select"
                        value={bindingType}
                        onChange={(e) => setBindingType(e.target.value)}
                      >
                        <option value="none">No Binding (PKR 0)</option>
                        <option value="stapled">Corner Stapled (+PKR 80)</option>
                        <option value="spiral">Clear Spiral Coil (+PKR 350)</option>
                        <option value="thermal">Thermal Hardcover (+PKR 550)</option>
                      </select>
                    </div>
                  </div>

                  <div className="ck-field">
                    <label className="ck-label" htmlFor="pr-pay">Payment Method</label>
                    <select
                      id="pr-pay"
                      className="ck-select"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    >
                      <option value="Cash on Pickup">Cash on Pickup</option>
                      <option value="Manual Payment Confirmation">Manual Payment Confirmation</option>
                    </select>
                  </div>

                  <div className="ck-field">
                    <label className="ck-label" htmlFor="pr-notes">Additional Instructions</label>
                    <textarea
                      id="pr-notes"
                      className="ck-textarea"
                      placeholder="Paper weight, cover color, slide layout (2 slides/page), or pickup deadline..."
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                    />
                  </div>

                  <button type="submit" className="ck-btn ck-btn--primary ck-btn--lg" disabled={submitting}>
                    <FileText size={17} />
                    <span>{submitting ? 'Uploading & Placing Order...' : 'Confirm & Place Print Order'}</span>
                  </button>
                </form>

                <aside className="ck-panel" style={{ position: 'sticky', top: 96 }}>
                  <h3 style={{ fontSize: 18, marginBottom: 14 }}>Instant Cost Estimate</h3>
                  <div className="ck-breakdown-box">
                    <div className="ck-breakdown-row">
                      <span>Service</span>
                      <strong>{serviceKind}</strong>
                    </div>
                    <div className="ck-breakdown-row">
                      <span>Total Pages ({pages} × {copies})</span>
                      <span className="tabular-nums">{pages * copies} pages</span>
                    </div>
                    <div className="ck-breakdown-row">
                      <span>Color / Sided</span>
                      <span>{colorMode === 'color' ? 'Color' : 'B&W'} · {sided === 'double' ? 'Duplex' : 'Single'}</span>
                    </div>
                    <div className="ck-breakdown-row">
                      <span>Binding</span>
                      <span style={{ textTransform: 'capitalize' }}>{bindingType}</span>
                    </div>
                    <div className="ck-breakdown-row ck-breakdown-row--total">
                      <span>Estimated Total</span>
                      <span className="tabular-nums">{formatCurrency(printEstimate)}</span>
                    </div>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--ck-text-secondary)', marginTop: 14 }}>
                    Uploaded files are stored privately in Firebase Storage and accessible only to you and the assigned campus print operator.
                  </p>
                </aside>
              </div>

              {academicServices.length > 0 && (
                <div style={{ marginTop: 48 }}>
                  <div className="ck-section-header" style={{ marginBottom: 22 }}>
                    <div>
                      <div className="ck-section-kicker">Print &amp; Binding Rate Card</div>
                      <h2 style={{ fontSize: 22 }}>Academic Print &amp; Binding Services ({academicServices.length})</h2>
                    </div>
                  </div>
                  <div className="ck-grid-3">
                    {academicServices.map((srv) => (
                      <article key={srv.serviceId} className="ck-card ck-card--interactive">
                        <div className="ck-card-media">
                          <ImageWithFallback src={srv.image} alt={srv.name} fallbackTitle={srv.name} />
                        </div>
                        <div className="ck-card-body">
                          <div className="ck-meta-line">
                            <span>{srv.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{srv.vendorName || 'Print Lab'}</span>
                          </div>
                          <h3 className="ck-card-title">{srv.name}</h3>
                          <p className="ck-card-desc">{srv.description}</p>
                          <div className="ck-card-footer">
                            <div>
                              <span className="ck-price">{formatCurrency(srv.price)}</span>
                              <span style={{ fontSize: 12, color: 'var(--ck-text-secondary)', marginLeft: 4 }}>
                                {srv.priceUnit}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="ck-btn ck-btn--outline ck-btn--sm"
                              onClick={() => {
                                setServiceKind(srv.category);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                            >
                              Select &amp; Upload
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : loading ? (
            <CardGridSkeleton count={3} />
          ) : foodItems.length === 0 ? (
            <EmptyState
              icon={Coffee}
              title="No campus food items listed yet"
              description="Partner restaurants and admins can add food items from their dashboard."
            />
          ) : (
            <div className="ck-grid-3">
              {foodItems.map((item) => (
                <article key={item.serviceId} className="ck-card ck-card--interactive">
                  <div className="ck-card-media">
                    <ImageWithFallback src={item.image} alt={item.name} fallbackTitle={item.name} />
                  </div>
                  <div className="ck-card-body">
                    <div className="ck-meta-line">
                      <span>{item.vendorName || 'Campus Kitchen'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.availability ? 'Ready to order' : 'Sold out'}</span>
                    </div>
                    <h3 className="ck-card-title">{item.name}</h3>
                    <p className="ck-card-desc">{item.description}</p>
                    <div className="ck-card-footer">
                      <span className="ck-price">{formatCurrency(item.price)}</span>
                      <button
                        type="button"
                        className="ck-btn ck-btn--primary ck-btn--sm"
                        disabled={!item.availability}
                        onClick={() => handleAddFood(item)}
                      >
                        <ShoppingBag size={14} />
                        <span>Add to Cart</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
