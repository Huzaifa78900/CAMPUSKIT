import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { ADMIN_EMAIL, auth, db } from '../firebase/config.js';
import { ensureUserProfile } from '../firebase/auth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [vendorProfile, setVendorProfile] = useState(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const refreshVendorProfile = useCallback(async (uid) => {
    if (!uid) {
      setVendorProfile(null);
      return null;
    }
    try {
      const q = query(collection(db, 'vendors'), where('ownerUid', '==', uid));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const vData = { id: snap.docs[0].id, ...snap.docs[0].data() };
        setVendorProfile(vData);
        return vData;
      }
      setVendorProfile(null);
      return null;
    } catch (error) {
      console.error('Vendor profile check:', error?.message || error);
      return null;
    }
  }, []);

  useEffect(() => {
    let unsubProfile = null;
    let unsubNotifs = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubNotifs) {
        unsubNotifs();
        unsubNotifs = null;
      }

      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setVendorProfile(null);
        setIsAdminDoc(false);
        setNotifications([]);
        setAuthReady(true);
        return;
      }

      try {
        await ensureUserProfile(user);
      } catch (err) {
        console.error('Profile sync check:', err?.message || err);
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        setIsAdminDoc(adminSnap.exists());
      } catch {
        setIsAdminDoc(false);
      }

      refreshVendorProfile(user.uid).catch(() => {});

      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data());
          }
          setAuthReady(true);
        },
        (error) => {
          console.error('User profile listener error:', error?.message || error);
          setAuthReady(true);
        }
      );

      const notifQ = query(collection(db, 'notifications'), where('userId', '==', user.uid));
      unsubNotifs = onSnapshot(
        notifQ,
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => {
              const ta = a.createdAt?.toMillis?.() || 0;
              const tb = b.createdAt?.toMillis?.() || 0;
              return tb - ta;
            });
          setNotifications(list);
        },
        (error) => {
          console.error('Notifications listener error:', error?.message || error);
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
      if (unsubNotifs) unsubNotifs();
    };
  }, [refreshVendorProfile]);

  const isAdmin = useMemo(() => {
    if (!firebaseUser) return false;
    const isBootstrapAdmin =
      firebaseUser.email === ADMIN_EMAIL && firebaseUser.emailVerified === true;
    return isBootstrapAdmin || isAdminDoc || profile?.role === 'admin';
  }, [firebaseUser, isAdminDoc, profile]);

  const isApprovedVendor = useMemo(() => {
    return vendorProfile?.approvalStatus === 'approved' || profile?.role === 'vendor';
  }, [vendorProfile, profile]);

  const isDisabled = profile?.accountStatus === 'disabled';

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value = {
    authReady,
    firebaseUser,
    profile,
    vendorProfile,
    isAdmin,
    isApprovedVendor,
    isDisabled,
    notifications,
    unreadCount,
    refreshVendorProfile: () => refreshVendorProfile(firebaseUser?.uid),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
