import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calculator,
  Camera,
  CheckCircle2,
  Coffee,
  Eye,
  EyeOff,
  GraduationCap,
  PenTool,
  Printer,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  loginWithEmail,
  loginWithGoogle,
  registerStudent,
  resetPassword,
} from '../../firebase/auth.js';
import { uploadFileToStorage } from '../../firebase/storage.js';
import { useToast } from '../../context/ToastContext.jsx';

const SPOTLIGHT_CARDS = [
  {
    label: 'Verified Campus Rental',
    badge: 'PKR · Per Day',
    title: 'TI-84 Plus CE Calculator',
    meta: 'Exam-approved · Engineering Annex Pickup',
    price: 'PKR 450 / day · Deposit PKR 3,000',
  },
  {
    label: 'Campus Cafe Menu',
    badge: 'Fresh Kitchen',
    title: 'Chicken Tikka Power Bowl',
    meta: 'Hot meal or Zinger combo · Zero queue',
    price: 'PKR 680 · Ready in 15 mins',
  },
  {
    label: 'Academic Bundle',
    badge: 'Save 30%',
    title: 'Exam Survival Kit',
    meta: 'Grid notebooks, 300 flashcards & study snacks',
    price: 'PKR 3,650 (Save PKR 1,550)',
  },
  {
    label: 'Print & Binding Lab',
    badge: 'Same-Day',
    title: 'Thesis Print & Spiral Binding',
    meta: 'Upload PDF directly · Central Library pickup',
    price: 'PKR 15 / page · Binding PKR 350',
  },
];

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export default function AuthPage() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [spotlightIdx, setSpotlightIdx] = useState(0);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Signup state
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [university, setUniversity] = useState('');
  const [studentId, setStudentId] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');

  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard/student';

  useEffect(() => {
    const timer = setInterval(() => {
      setSpotlightIdx((idx) => (idx + 1) % SPOTLIGHT_CARDS.length);
    }, 3800);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  const formatAuthError = (err) => {
    const code = err?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is disabled in Firebase Console (Authentication → Sign-in method). Click "Continue with Google" below to sign in right away, or enable Email/Password in Firebase Console.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Try logging in instead.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      return 'Incorrect email or password. Please check and try again.';
    }
    if (code === 'auth/user-not-found') {
      return 'No CampusKit account found with this email.';
    }
    if (code === 'auth/invalid-email') {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters long.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/popup-blocked') {
      return 'Google sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Google sign-in window was closed before completing.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'This domain is not yet authorized in Firebase Console → Authentication → Settings → Authorized domains.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Network connection error. Please check your internet and try again.';
    }
    const msg = err?.message || '';
    if (msg.startsWith('{')) {
      try {
        const parsed = JSON.parse(msg);
        if (parsed?.error) return `Account profile sync error: ${parsed.error}`;
      } catch {
        // Not JSON
      }
    }
    return msg || 'Authentication failed. Please try again.';
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!loginEmail.trim() || !loginPassword) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    setLoading(true);
    try {
      await loginWithEmail(loginEmail, loginPassword, rememberMe);
      addToast('Welcome back to CampusKit!');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!signupEmail.includes('@') || signupEmail.trim().length < 5) {
      setErrorMsg('Please enter a valid university or personal email.');
      return;
    }
    if (signupPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (signupPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!university.trim()) {
      setErrorMsg('Please enter your university or college name.');
      return;
    }
    if (!acceptTerms) {
      setErrorMsg('Please accept the Terms and Conditions to continue.');
      return;
    }

    setLoading(true);
    try {
      let profileImage = '';
      if (avatarFile) {
        try {
          const uploaded = await uploadFileToStorage(avatarFile, 'avatars');
          profileImage = uploaded.url || '';
        } catch {
          // Proceed cleanly if Storage bucket rules require auth before upload
        }
      }

      await registerStudent({
        fullName,
        email: signupEmail,
        password: signupPassword,
        university,
        studentId,
        phone,
        profileImage,
      });

      addToast('Account created! Welcome to CampusKit.');
      navigate('/dashboard/student', { replace: true });
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      await loginWithGoogle();
      addToast('Signed in with Google');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!forgotEmail.includes('@')) {
      setErrorMsg('Enter your registered email to receive a reset link.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(forgotEmail);
      setInfoMsg('Password reset link sent! Please check your inbox and spam folder.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const currentSpotlight = SPOTLIGHT_CARDS[spotlightIdx];
  const passStrength =
    signupPassword.length === 0
      ? 0
      : signupPassword.length < 6
      ? 30
      : signupPassword.length < 10
      ? 68
      : 100;
  const passColor =
    passStrength <= 30 ? '#dc2626' : passStrength <= 68 ? '#f4a261' : '#128c7e';

  return (
    <div className="ck-auth-shell">
      {/* Left Animated CampusKit Showcase */}
      <section className="ck-auth-visual" aria-label="CampusKit Showcase">
        <div className="ck-auth-grid-bg" aria-hidden="true" />
        <div className="ck-auth-shape ck-auth-shape--teal" aria-hidden="true" />
        <div className="ck-auth-shape ck-auth-shape--yellow" aria-hidden="true" />
        <div className="ck-auth-shape ck-auth-shape--pink" aria-hidden="true" />
        <div className="ck-auth-shape ck-auth-shape--orange" aria-hidden="true" />

        <div className="ck-auth-top">
          <div className="ck-auth-brand-row">
            <Link to="/" className="ck-auth-brand">
              <span className="ck-brand-mark" style={{ backgroundColor: 'var(--ck-teal)' }}>
                <GraduationCap size={18} />
              </span>
              <span>CampusKit</span>
            </Link>

            <span className="ck-auth-live-pill">
              <span className="ck-live-dot" aria-hidden="true" />
              <span>All Campus Prices in PKR</span>
            </span>
          </div>

          <div className="ck-auth-hero-copy">
            <div className="ck-auth-tagline">Buy Less. Rent More. Study Better.</div>
            <h1>Your complete university marketplace in one smart kit.</h1>
            <p className="ck-auth-sub">
              Shop stationery &amp; study bundles, rent calculators or DSLR cameras by the day, and order hot campus meals or thesis printing right to your student hub.
            </p>
          </div>
        </div>

        {/* Live Floating & Orbiting CampusKit Stage */}
        <div className="ck-auth-stage">
          <div className="ck-stage-orbit-ring" aria-hidden="true" />
          <div className="ck-stage-orbit-inner" aria-hidden="true" />

          <div className="ck-float-emblem ck-float-emblem--pen" aria-hidden="true">
            <PenTool size={18} />
          </div>
          <div className="ck-float-emblem ck-float-emblem--cam" aria-hidden="true">
            <Camera size={18} />
          </div>

          <div className="ck-float-item ck-float-item--calc" aria-hidden="true">
            <span className="ck-float-icon-badge" style={{ backgroundColor: 'rgba(249, 213, 110, 0.18)' }}>
              <Calculator size={19} color="#F9D56E" />
            </span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>TI-84 Plus CE</div>
              <div style={{ fontSize: 11, opacity: 0.82 }}>PKR 450 / day</div>
            </div>
          </div>

          <div className="ck-float-item ck-float-item--book" aria-hidden="true">
            <span className="ck-float-icon-badge" style={{ backgroundColor: 'rgba(207, 233, 229, 0.2)' }}>
              <BookOpen size={19} color="#CFE9E5" />
            </span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>Exam Survival Kit</div>
              <div style={{ fontSize: 11, opacity: 0.82 }}>Save PKR 1,550</div>
            </div>
          </div>

          <div className="ck-float-preview" aria-live="polite">
            <div className="ck-float-preview-top">
              <span className="ck-float-preview-label">{currentSpotlight.label}</span>
              <span className="ck-float-preview-badge">{currentSpotlight.badge}</span>
            </div>
            <div key={spotlightIdx} className="ck-float-preview-body">
              <div className="ck-float-preview-title">{currentSpotlight.title}</div>
              <div className="ck-float-preview-meta">{currentSpotlight.meta}</div>
              <div className="ck-float-preview-price">{currentSpotlight.price}</div>
            </div>
            <div className="ck-stage-dots">
              {SPOTLIGHT_CARDS.map((card, idx) => (
                <button
                  key={card.title}
                  type="button"
                  className={`ck-stage-dot ${idx === spotlightIdx ? 'active' : ''}`}
                  aria-label={`Show ${card.title}`}
                  onClick={() => setSpotlightIdx(idx)}
                />
              ))}
            </div>
          </div>

          <div className="ck-float-item ck-float-item--grad" aria-hidden="true">
            <span className="ck-float-icon-badge" style={{ backgroundColor: 'rgba(255, 111, 181, 0.2)' }}>
              <Printer size={19} color="#FF6FB5" />
            </span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>Thesis Printing</div>
              <div style={{ fontSize: 11, opacity: 0.82 }}>PKR 15 / page</div>
            </div>
          </div>

          <div className="ck-float-item ck-float-item--bag" aria-hidden="true">
            <span className="ck-float-icon-badge" style={{ backgroundColor: 'rgba(244, 162, 97, 0.22)' }}>
              <Coffee size={19} color="#F4A261" />
            </span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>Campus Cafe</div>
              <div style={{ fontSize: 11, opacity: 0.82 }}>Chai from PKR 150</div>
            </div>
          </div>
        </div>

        <div className="ck-auth-bottom-strip">
          <div className="ck-auth-perks">
            <span className="ck-auth-perk">
              <ShieldCheck size={15} color="#CFE9E5" />
              <span>100% Refundable Rental Deposits</span>
            </span>
            <span className="ck-auth-perk">
              <Sparkles size={15} color="#F9D56E" />
              <span>Student Union Same-Day Pickup</span>
            </span>
          </div>
          <span>Cash on Pickup / Delivery</span>
        </div>
      </section>

      {/* Right Interactive Auth Forms */}
      <section className="ck-auth-form-pane">
        <div className="ck-auth-card">
          <div className="ck-auth-switch" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'active' : ''}
              onClick={() => {
                setMode('login');
                setErrorMsg('');
                setInfoMsg('');
              }}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={mode === 'signup' ? 'active' : ''}
              onClick={() => {
                setMode('signup');
                setErrorMsg('');
                setInfoMsg('');
              }}
            >
              Create Account
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: '11px 13px',
                borderRadius: 10,
                backgroundColor: 'var(--ck-danger-bg)',
                border: '1px solid rgba(220, 38, 38, 0.22)',
                color: 'var(--ck-danger)',
                fontSize: 13,
                lineHeight: 1.5,
                marginBottom: 14,
                fontWeight: 500,
              }}
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              style={{
                padding: '11px 13px',
                borderRadius: 10,
                backgroundColor: 'var(--ck-success-bg)',
                border: '1px solid rgba(22, 163, 74, 0.22)',
                color: 'var(--ck-success)',
                fontSize: 13,
                lineHeight: 1.5,
                marginBottom: 14,
                fontWeight: 500,
              }}
            >
              {infoMsg}
            </div>
          )}

          {mode === 'login' && (
            <form className="ck-auth-form" onSubmit={handleLogin}>
              <div>
                <h2 style={{ fontSize: 22, marginBottom: 4 }}>Welcome back</h2>
                <p style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>
                  Sign in to access your orders, equipment rentals, and saved cart.
                </p>
              </div>

              <button
                type="button"
                className="ck-google-btn"
                onClick={handleGoogle}
                disabled={loading}
              >
                <GoogleIcon />
                <span>Continue with Google</span>
              </button>

              <div className="ck-divider-or">or sign in with email</div>

              <div className="ck-field">
                <label className="ck-label" htmlFor="login-email">Email Address</label>
                <input
                  id="login-email"
                  type="email"
                  className="ck-input"
                  placeholder="student@university.edu.pk"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="ck-field">
                <label className="ck-label" htmlFor="login-pass">Password</label>
                <div className="ck-password-wrap">
                  <input
                    id="login-pass"
                    type={showPass ? 'text' : 'password'}
                    className="ck-input"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="ck-password-toggle"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPass((v) => !v)}
                  >
                    {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Remember me</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--ck-teal)',
                    fontWeight: 600,
                    padding: 0,
                  }}
                >
                  Forgot password?
                </button>
              </div>

              <button type="submit" className="ck-btn ck-btn--primary ck-btn--lg ck-btn--full" disabled={loading}>
                {loading ? 'Signing in...' : 'Log In to CampusKit'}
              </button>

              <p style={{ textAlign: 'center', fontSize: 13.5, color: 'var(--ck-text-secondary)', marginTop: 4 }}>
                New to CampusKit?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  style={{ background: 'transparent', border: 'none', color: 'var(--ck-teal)', fontWeight: 700, padding: 0 }}
                >
                  Create student account
                </button>
              </p>
            </form>
          )}

          {mode === 'signup' && (
            <form className="ck-auth-form" onSubmit={handleSignup}>
              <div>
                <h2 style={{ fontSize: 22, marginBottom: 4 }}>Create your student account</h2>
                <p style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>
                  Join CampusKit to shop, rent lab &amp; media gear, and order campus food.
                </p>
              </div>

              <button
                type="button"
                className="ck-google-btn"
                onClick={handleGoogle}
                disabled={loading}
              >
                <GoogleIcon />
                <span>Quick Sign Up with Google</span>
              </button>

              <div className="ck-divider-or">or register with email</div>

              <div className="ck-grid-2" style={{ gap: 12 }}>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="su-name">Full Name</label>
                  <input
                    id="su-name"
                    type="text"
                    className="ck-input"
                    placeholder="Ayesha Khan"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    required
                  />
                </div>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="su-uni">University</label>
                  <input
                    id="su-uni"
                    type="text"
                    className="ck-input"
                    placeholder="NUST / FAST / LUMS"
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="ck-field">
                <label className="ck-label" htmlFor="su-email">Email Address</label>
                <input
                  id="su-email"
                  type="email"
                  className="ck-input"
                  placeholder="ayesha@university.edu.pk"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="ck-grid-2" style={{ gap: 12 }}>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="su-pass">Password</label>
                  <div className="ck-password-wrap">
                    <input
                      id="su-pass"
                      type={showPass ? 'text' : 'password'}
                      className="ck-input"
                      placeholder="Min 6 chars"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      className="ck-password-toggle"
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPass((v) => !v)}
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {signupPassword && (
                    <div className="ck-pass-meter" aria-hidden="true">
                      <div
                        className="ck-pass-meter-fill"
                        style={{ width: `${passStrength}%`, backgroundColor: passColor }}
                      />
                    </div>
                  )}
                </div>

                <div className="ck-field">
                  <label className="ck-label" htmlFor="su-confirm">Confirm Password</label>
                  <div className="ck-password-wrap">
                    <input
                      id="su-confirm"
                      type={showConfirmPass ? 'text' : 'password'}
                      className="ck-input"
                      placeholder="Repeat password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      className="ck-password-toggle"
                      aria-label={showConfirmPass ? 'Hide password' : 'Show password'}
                      onClick={() => setShowConfirmPass((v) => !v)}
                    >
                      {showConfirmPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {confirmPassword && signupPassword === confirmPassword && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: 'var(--ck-teal)', marginTop: 4, fontWeight: 600 }}>
                      <CheckCircle2 size={12} />
                      <span>Passwords match</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="ck-grid-2" style={{ gap: 12 }}>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="su-sid">Student ID (Optional)</label>
                  <input
                    id="su-sid"
                    type="text"
                    className="ck-input"
                    placeholder="22F-3041"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                  />
                </div>
                <div className="ck-field">
                  <label className="ck-label" htmlFor="su-phone">Phone (Optional)</label>
                  <input
                    id="su-phone"
                    type="tel"
                    className="ck-input"
                    placeholder="+92 300 1234567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="ck-field">
                <label className="ck-label" htmlFor="su-avatar">Profile Picture (Optional)</label>
                <label htmlFor="su-avatar" className="ck-avatar-upload-box">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar preview" className="ck-avatar-mini-preview" />
                  ) : (
                    <Upload size={16} color="var(--ck-teal)" />
                  )}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {avatarFile ? avatarFile.name : 'Choose JPG or PNG photo'}
                  </span>
                </label>
                <input
                  id="su-avatar"
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5, cursor: 'pointer', color: 'var(--ck-text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  style={{ marginTop: 3 }}
                />
                <span>
                  I agree to CampusKit&apos;s student marketplace terms and refundable PKR rental deposit guidelines.
                </span>
              </label>

              <button type="submit" className="ck-btn ck-btn--primary ck-btn--lg ck-btn--full" disabled={loading}>
                {loading ? 'Creating Account...' : 'Create CampusKit Account'}
              </button>

              <p style={{ textAlign: 'center', fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  style={{ background: 'transparent', border: 'none', color: 'var(--ck-teal)', fontWeight: 700, padding: 0 }}
                >
                  Log in
                </button>
              </p>
            </form>
          )}

          {mode === 'forgot' && (
            <form className="ck-auth-form" onSubmit={handleForgot}>
              <div>
                <h2 style={{ fontSize: 22, marginBottom: 4 }}>Reset your password</h2>
                <p style={{ fontSize: 13.5, color: 'var(--ck-text-secondary)' }}>
                  Enter your registered email and we will send a Firebase password reset link.
                </p>
              </div>
              <div className="ck-field">
                <label className="ck-label" htmlFor="fp-email">Email Address</label>
                <input
                  id="fp-email"
                  type="email"
                  className="ck-input"
                  placeholder="student@university.edu.pk"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="ck-btn ck-btn--primary ck-btn--lg ck-btn--full" disabled={loading}>
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
              <button
                type="button"
                className="ck-btn ck-btn--ghost ck-btn--full"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
              >
                Back to Login
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
