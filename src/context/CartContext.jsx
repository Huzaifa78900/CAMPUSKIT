import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import {
  fetchCartFromFirestore,
  fetchWishlistFromFirestore,
  syncCartToFirestore,
  syncWishlistToFirestore,
} from '../firebase/firestore.js';
import { getDiscountedPrice } from '../utils/formatters.js';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { firebaseUser, authReady } = useAuth();
  const [items, setItems] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      setWishlist([]);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const [remoteCart, remoteWishlist] = await Promise.all([
          fetchCartFromFirestore(firebaseUser.uid),
          fetchWishlistFromFirestore(firebaseUser.uid),
        ]);
        if (cancelled) return;

        // Merge any guest items added before signing in
        setItems((currentLocal) => {
          const mergedMap = new Map();
          [...(remoteCart || []), ...currentLocal].forEach((entry) => {
            const key = `${entry.type}_${entry.id}`;
            if (mergedMap.has(key)) {
              const existing = mergedMap.get(key);
              mergedMap.set(key, {
                ...existing,
                quantity: Math.min(25, existing.quantity + entry.quantity),
              });
            } else {
              mergedMap.set(key, entry);
            }
          });
          const merged = Array.from(mergedMap.values());
          if (currentLocal.length > 0) {
            syncCartToFirestore(firebaseUser.uid, merged).catch(() => {});
          }
          return merged;
        });

        setWishlist(remoteWishlist || []);
      } catch {
        // Handled by firestore error layer
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [firebaseUser, authReady]);

  const persistCart = useCallback(
    (nextItems) => {
      if (firebaseUser) {
        syncCartToFirestore(firebaseUser.uid, nextItems).catch(() => {});
      }
    },
    [firebaseUser]
  );

  const addToCart = useCallback(
    (item, quantity = 1) => {
      setItems((prev) => {
        const key = `${item.type}_${item.id}`;
        const idx = prev.findIndex((i) => `${i.type}_${i.id}` === key);
        let next;
        if (idx >= 0) {
          next = prev.map((entry, i) =>
            i === idx ? { ...entry, quantity: Math.min(50, entry.quantity + quantity) } : entry
          );
        } else {
          const unitPrice =
            item.type === 'product'
              ? getDiscountedPrice(item.price, item.discountPercent || 0)
              : Number(item.price || item.bundlePrice || 0);
          next = [
            ...prev,
            {
              id: item.id,
              type: item.type || 'product',
              name: item.name,
              price: unitPrice,
              image: item.image || '',
              vendorId: item.vendorId || 'campuskit',
              ownerUid: item.ownerUid || '',
              vendorName: item.vendorName || 'CampusKit',
              quantity,
            },
          ];
        }
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const updateQuantity = useCallback(
    (id, type, quantity) => {
      setItems((prev) => {
        const next =
          quantity <= 0
            ? prev.filter((i) => !(i.id === id && i.type === type))
            : prev.map((i) =>
                i.id === id && i.type === type ? { ...i, quantity: Math.min(50, quantity) } : i
              );
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const removeFromCart = useCallback(
    (id, type) => {
      setItems((prev) => {
        const next = prev.filter((i) => !(i.id === id && i.type === type));
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const clearCart = useCallback(() => {
    setItems([]);
    if (firebaseUser) {
      syncCartToFirestore(firebaseUser.uid, []).catch(() => {});
    }
  }, [firebaseUser]);

  const toggleWishlist = useCallback(
    (item) => {
      if (!firebaseUser) return false;
      setWishlist((prev) => {
        const exists = prev.some((w) => w.id === item.id);
        const next = exists
          ? prev.filter((w) => w.id !== item.id)
          : [
              ...prev,
              {
                id: item.id,
                type: item.type || 'product',
                name: item.name,
                price: Number(item.price || 0),
                image: item.image || '',
                category: item.category || '',
              },
            ].slice(0, 50);
        syncWishlistToFirestore(firebaseUser.uid, next).catch(() => {});
        return next;
      });
      return true;
    },
    [firebaseUser]
  );

  const isWishlisted = useCallback(
    (id) => wishlist.some((w) => w.id === id),
    [wishlist]
  );

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.quantity || 1), 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        wishlist,
        cartOpen,
        setCartOpen,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        toggleWishlist,
        isWishlisted,
        itemCount,
        subtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
