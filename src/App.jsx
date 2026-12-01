import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { ToastProvider, useToast } from './context/ToastContext.jsx';
import { fetchCollection } from './firebase/firestore.js';
import { CATALOG_PROMOTIONS, seedCampusKitCatalog } from './firebase/seedData.js';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import Navbar from './components/navbar/Navbar.jsx';
import Footer from './components/footer/Footer.jsx';
import CartDrawer from './components/modals/CartDrawer.jsx';

import HomePage from './pages/Home/HomePage.jsx';
import AuthPage from './pages/Auth/AuthPage.jsx';
import BuyPage from './pages/Buy/BuyPage.jsx';
import ProductDetailPage from './pages/Buy/ProductDetailPage.jsx';
import RentPage from './pages/Rent/RentPage.jsx';
import RentalDetailPage from './pages/Rent/RentalDetailPage.jsx';
import ServicesPage from './pages/Services/ServicesPage.jsx';
import BundlesPage from './pages/Bundles/BundlesPage.jsx';
import CheckoutPage from './pages/Checkout/CheckoutPage.jsx';
import AboutPage from './pages/About/AboutPage.jsx';

import StudentDashboard from './dashboards/Student/StudentDashboard.jsx';
import VendorDashboard from './dashboards/Vendor/VendorDashboard.jsx';
import AdminDashboard from './dashboards/Admin/AdminDashboard.jsx';

function AppShell() {
  const location = useLocation();
  const { authReady, firebaseUser, isAdmin } = useAuth();
  const { addToast } = useToast();
  const [promoBanner, setPromoBanner] = useState(null);
  const autoSeededRef = useRef(false);

  useEffect(() => {
    fetchCollection('promotions')
      .then((list) => {
        const active = (list || []).find((p) => p.active);
        setPromoBanner(active || CATALOG_PROMOTIONS[0]);
      })
      .catch(() => {
        setPromoBanner(CATALOG_PROMOTIONS[0]);
      });
  }, []);

  useEffect(() => {
    if (!authReady || !isAdmin || !firebaseUser || autoSeededRef.current) return;
    autoSeededRef.current = true;
    (async () => {
      try {
        const [prods, rents, bnds, srvs] = await Promise.all([
          fetchCollection('products'),
          fetchCollection('rentals'),
          fetchCollection('bundles'),
          fetchCollection('services'),
        ]);
        if (
          (prods?.length || 0) < 30 ||
          (rents?.length || 0) < 35 ||
          (bnds?.length || 0) < 5 ||
          (srvs?.length || 0) < 14
        ) {
          await seedCampusKitCatalog(firebaseUser);
          addToast('Catalog synced: 5+ sample items ready across every category!');
        }
      } catch {
        // Admin can still manually trigger sync from Home or Admin Console
      }
    })();
  }, [authReady, isAdmin, firebaseUser, addToast]);

  const isAuthPage = location.pathname === '/auth';
  const isDashboard = location.pathname.startsWith('/dashboard');

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {!isAuthPage && <Navbar promoBanner={promoBanner} />}
      <CartDrawer />

      <div style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/buy" element={<BuyPage />} />
          <Route path="/buy/:productId" element={<ProductDetailPage />} />
          <Route path="/rent" element={<RentPage />} />
          <Route path="/rent/:rentalId" element={<RentalDetailPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/bundles" element={<BundlesPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/about" element={<AboutPage />} />

          <Route
            path="/dashboard/student"
            element={
              <ProtectedRoute>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/vendor"
            element={
              <ProtectedRoute requiredRole="vendor">
                <VendorDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/admin"
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      {!isAuthPage && !isDashboard && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <AppShell />
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
