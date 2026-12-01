import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './config.js';
import { OperationType, handleFirestoreError } from './errors.js';
import { generateId, getDatesInRange } from '../utils/formatters.js';

// ==================== GENERIC HELPERS ====================
export async function fetchCollection(collectionName, constraints = []) {
  try {
    const colRef = collection(db, collectionName);
    const q = constraints.length > 0 ? query(colRef, ...constraints) : colRef;
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export function subscribeCollection(collectionName, constraints = [], onData, onError) {
  const colRef = collection(db, collectionName);
  const q = constraints.length > 0 ? query(colRef, ...constraints) : colRef;
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, collectionName);
    }
  );
}

// ==================== NOTIFICATIONS ====================
export async function createNotification({ userId, title, message, type = 'info', link = '/dashboard/student' }) {
  if (!userId) return null;
  const notificationId = generateId('notif');
  const path = `notifications/${notificationId}`;
  try {
    await setDoc(doc(db, 'notifications', notificationId), {
      notificationId,
      userId,
      title: String(title || '').slice(0, 140),
      message: String(message || '').slice(0, 600),
      type: String(type || 'info').slice(0, 40),
      link: String(link || '').slice(0, 200),
      read: false,
      createdAt: serverTimestamp(),
    });
    return notificationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(notificationId) {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(notifications) {
  const unread = notifications.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'notifications', n.notificationId || n.id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

// ==================== USERS & PROFILE ====================
export async function updateUserProfile(uid, updates) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: String(updates.fullName || '').slice(0, 100),
      phone: String(updates.phone || '').slice(0, 30),
      university: String(updates.university || '').slice(0, 150),
      studentId: String(updates.studentId || '').slice(0, 60),
      profileImage: String(updates.profileImage || '').slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserStatus(uid, accountStatus, role) {
  const path = `users/${uid}`;
  try {
    const payload = {
      accountStatus,
      updatedAt: serverTimestamp(),
    };
    if (role) payload.role = role;
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== VENDORS ====================
export async function applyForVendor(uid, vendorInput) {
  const vendorId = generateId('vnd');
  const path = `vendors/${vendorId}`;
  try {
    await setDoc(doc(db, 'vendors', vendorId), {
      vendorId,
      ownerUid: uid,
      businessName: String(vendorInput.businessName || '').trim().slice(0, 120),
      description: String(vendorInput.description || '').trim().slice(0, 1000),
      contactEmail: String(vendorInput.contactEmail || '').trim().slice(0, 160),
      contactPhone: String(vendorInput.contactPhone || '').trim().slice(0, 30),
      address: String(vendorInput.address || '').trim().slice(0, 240),
      categories: Array.isArray(vendorInput.categories) ? vendorInput.categories.slice(0, 10) : ['Stationery'],
      approvalStatus: 'pending',
      createdAt: serverTimestamp(),
    });
    return vendorId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVendorProfile(vendorId, updates) {
  const path = `vendors/${vendorId}`;
  try {
    await updateDoc(doc(db, 'vendors', vendorId), {
      businessName: String(updates.businessName || '').slice(0, 120),
      description: String(updates.description || '').slice(0, 1000),
      contactEmail: String(updates.contactEmail || '').slice(0, 160),
      contactPhone: String(updates.contactPhone || '').slice(0, 30),
      address: String(updates.address || '').slice(0, 240),
      categories: Array.isArray(updates.categories) ? updates.categories.slice(0, 10) : [],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateVendorApproval(vendor, approvalStatus) {
  const path = `vendors/${vendor.vendorId}`;
  try {
    await updateDoc(doc(db, 'vendors', vendor.vendorId), {
      approvalStatus,
      updatedAt: serverTimestamp(),
    });

    // Update user role when approved or suspended
    if (vendor.ownerUid) {
      const userRef = doc(db, 'users', vendor.ownerUid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists() && userSnap.data().role !== 'admin') {
        await updateDoc(userRef, {
          role: approvalStatus === 'approved' ? 'vendor' : 'student',
          updatedAt: serverTimestamp(),
        });
      }
      await createNotification({
        userId: vendor.ownerUid,
        title: `Vendor Application ${approvalStatus.charAt(0).toUpperCase() + approvalStatus.slice(1)}`,
        message:
          approvalStatus === 'approved'
            ? `Congratulations! Your vendor store "${vendor.businessName}" is now approved. You can add products, rentals, and services from the Vendor Dashboard.`
            : `Your vendor store "${vendor.businessName}" status was updated to ${approvalStatus}.`,
        type: approvalStatus === 'approved' ? 'success' : 'warning',
        link: approvalStatus === 'approved' ? '/dashboard/vendor' : '/dashboard/student',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== PRODUCTS ====================
export async function saveProduct(productData, existingId = null) {
  const productId = existingId || generateId('prd');
  const path = `products/${productId}`;
  const images = (productData.images || []).filter(Boolean).slice(0, 6);
  const payload = {
    productId,
    vendorId: productData.vendorId,
    ownerUid: productData.ownerUid,
    vendorName: String(productData.vendorName || 'CampusKit Partner').slice(0, 120),
    name: String(productData.name || '').trim().slice(0, 140),
    description: String(productData.description || '').trim().slice(0, 2000),
    category: String(productData.category || 'Stationery').slice(0, 80),
    price: Number(productData.price || 0),
    discountPercent: Number(productData.discountPercent || 0),
    images,
    stock: Number(productData.stock || 0),
    availability: Boolean(productData.availability),
    rating: Number(productData.rating || 4.8),
    reviewCount: Number(productData.reviewCount || 0),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'products', productId), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'products', productId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return productId;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeProduct(productId) {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== RENTALS & ATOMIC BOOKING ====================
export async function saveRental(rentalData, existingId = null) {
  const rentalId = existingId || generateId('rnt');
  const path = `rentals/${rentalId}`;
  const images = (rentalData.images || []).filter(Boolean).slice(0, 6);
  const payload = {
    rentalId,
    vendorId: rentalData.vendorId,
    ownerUid: rentalData.ownerUid,
    vendorName: String(rentalData.vendorName || 'CampusKit Gear Hub').slice(0, 120),
    name: String(rentalData.name || '').trim().slice(0, 140),
    description: String(rentalData.description || '').trim().slice(0, 2000),
    category: String(rentalData.category || 'Calculators').slice(0, 80),
    dailyPrice: Number(rentalData.dailyPrice || 0),
    replacementValue: Number(rentalData.replacementValue || 0),
    securityDeposit: Number(rentalData.securityDeposit || 0),
    condition: String(rentalData.condition || 'Excellent').slice(0, 60),
    rules: String(rentalData.rules || '').slice(0, 1000),
    pickupLocation: String(rentalData.pickupLocation || 'Main Campus Student Hub').slice(0, 200),
    images,
    availability: Boolean(rentalData.availability),
    rating: Number(rentalData.rating || 4.9),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'rentals', rentalId), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'rentals', rentalId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return rentalId;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeRental(rentalId) {
  const path = `rentals/${rentalId}`;
  try {
    await deleteDoc(doc(db, 'rentals', rentalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchBookedDatesForRental(rentalId) {
  const path = `rentals/${rentalId}/bookedDates`;
  try {
    const snap = await getDocs(collection(db, 'rentals', rentalId, 'bookedDates'));
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createRentalBookingAtomic({
  rental,
  student,
  startDate,
  endDate,
  pickupNotes = '',
}) {
  const dates = getDatesInRange(startDate, endDate);
  if (dates.length === 0) {
    throw new Error('Please select a valid rental start and return date.');
  }
  if (dates.length > 60) {
    throw new Error('Maximum rental duration is 60 days.');
  }

  const bookingId = generateId('bkg');
  const bookingPath = `rentalBookings/${bookingId}`;
  const rentalAmount = Number((dates.length * Number(rental.dailyPrice || 0)).toFixed(2));
  const depositAmount = Number(rental.securityDeposit || 0);

  try {
    await runTransaction(db, async (transaction) => {
      // Check every requested date lock inside the transaction
      const dateRefs = dates.map((d) => doc(db, 'rentals', rental.rentalId, 'bookedDates', d));
      const dateSnaps = await Promise.all(dateRefs.map((r) => transaction.get(r)));

      const conflicts = [];
      dateSnaps.forEach((snap, idx) => {
        if (snap.exists()) conflicts.push(dates[idx]);
      });

      if (conflicts.length > 0) {
        throw new Error(
          `Selected dates conflict with an existing reservation (${conflicts.slice(0, 3).join(', ')}). Please pick different dates.`
        );
      }

      dateRefs.forEach((dateRef, idx) => {
        transaction.set(dateRef, {
          date: dates[idx],
          bookingId,
          studentId: student.uid,
          createdAt: serverTimestamp(),
        });
      });

      transaction.set(doc(db, 'rentalBookings', bookingId), {
        bookingId,
        studentId: student.uid,
        studentName: String(student.fullName || 'Student').slice(0, 100),
        studentPhone: String(student.phone || '').slice(0, 30),
        rentalId: rental.rentalId,
        rentalName: String(rental.name || '').slice(0, 140),
        vendorId: rental.vendorId,
        ownerUid: rental.ownerUid,
        startDate,
        endDate,
        rentalDays: dates.length,
        rentalAmount,
        depositAmount,
        depositStatus: 'held',
        pickupNotes: String(pickupNotes || '').slice(0, 400),
        status: 'Pending',
        createdAt: serverTimestamp(),
      });
    });

    await createNotification({
      userId: student.uid,
      title: 'Rental Booking Submitted',
      message: `Booking ${bookingId} for "${rental.name}" (${startDate} to ${endDate}) is pending confirmation.`,
      type: 'info',
      link: '/dashboard/student',
    });

    if (rental.ownerUid && rental.ownerUid !== student.uid) {
      await createNotification({
        userId: rental.ownerUid,
        title: 'New Rental Booking Request',
        message: `${student.fullName || 'A student'} requested "${rental.name}" from ${startDate} to ${endDate}.`,
        type: 'info',
        link: '/dashboard/vendor',
      });
    }

    return {
      bookingId,
      rentalDays: dates.length,
      rentalAmount,
      depositAmount,
      startDate,
      endDate,
    };
  } catch (error) {
    if (error.message && error.message.includes('conflict')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, bookingPath);
  }
}

export async function updateRentalBookingStatus(booking, updates) {
  const path = `rentalBookings/${booking.bookingId}`;
  try {
    await updateDoc(doc(db, 'rentalBookings', booking.bookingId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });

    // Release bookedDates if cancelled or returned/completed
    if (updates.status === 'Cancelled' || updates.status === 'Returned' || updates.status === 'Completed') {
      const dates = getDatesInRange(booking.startDate, booking.endDate);
      const batch = writeBatch(db);
      dates.forEach((d) => {
        batch.delete(doc(db, 'rentals', booking.rentalId, 'bookedDates', d));
      });
      await batch.commit();
    }

    if (booking.studentId) {
      await createNotification({
        userId: booking.studentId,
        title: `Rental Status: ${updates.status || booking.status}`,
        message: `Your rental booking ${booking.bookingId} for "${booking.rentalName}" is now ${updates.status || booking.status}.`,
        type: updates.status === 'Overdue' || updates.status === 'Cancelled' ? 'warning' : 'success',
        link: '/dashboard/student',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== ORDERS (BUY, BUNDLES, FOOD, PRINTING) ====================
export async function createOrder({
  studentId,
  items,
  orderType = 'product',
  subtotal,
  deliveryFee,
  discount,
  promoCode = '',
  total,
  paymentMethod,
  deliveryInformation,
  printDetails = null,
}) {
  const orderId = generateId('ord');
  const path = `orders/${orderId}`;
  const vendorIds = Array.from(
    new Set(
      items
        .map((it) => it.ownerUid || it.vendorOwnerUid)
        .filter((v) => typeof v === 'string' && v.length > 0)
    )
  ).slice(0, 20);

  const payload = {
    orderId,
    studentId,
    vendorIds,
    items: items.slice(0, 50),
    orderType,
    subtotal: Number(subtotal || 0),
    deliveryFee: Number(deliveryFee || 0),
    discount: Number(discount || 0),
    promoCode: String(promoCode || '').slice(0, 40),
    total: Number(total || 0),
    paymentMethod,
    paymentStatus: 'Pending',
    deliveryInformation,
    orderStatus: 'Pending',
    createdAt: serverTimestamp(),
  };

  if (printDetails) {
    payload.printDetails = printDetails;
  }

  try {
    await setDoc(doc(db, 'orders', orderId), payload);

    await createNotification({
      userId: studentId,
      title: 'Order Placed Successfully',
      message: `Order ${orderId} (PKR ${Math.round(Number(total || 0)).toLocaleString('en-PK')}) has been received and is pending confirmation.`,
      type: 'success',
      link: '/dashboard/student',
    });

    for (const vUid of vendorIds) {
      if (vUid !== studentId) {
        await createNotification({
          userId: vUid,
          title: 'New Incoming Order',
          message: `You received a new order (${orderId}) with ${items.length} item(s).`,
          type: 'info',
          link: '/dashboard/vendor',
        });
      }
    }

    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatus(order, updates) {
  const path = `orders/${order.orderId}`;
  try {
    await updateDoc(doc(db, 'orders', order.orderId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });

    if (order.studentId && updates.orderStatus) {
      await createNotification({
        userId: order.studentId,
        title: `Order ${updates.orderStatus}`,
        message: `Order ${order.orderId} is now ${updates.orderStatus}.${updates.rejectionReason ? ` Note: ${updates.rejectionReason}` : ''}`,
        type: updates.orderStatus === 'Cancelled' ? 'warning' : 'success',
        link: '/dashboard/student',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== BUNDLES, SERVICES, PROMOTIONS, CATEGORIES, ANNOUNCEMENTS ====================
export async function saveBundle(data, existingId = null) {
  const bundleId = existingId || generateId('bnd');
  const path = `bundles/${bundleId}`;
  const payload = {
    bundleId,
    name: String(data.name || '').trim().slice(0, 140),
    description: String(data.description || '').trim().slice(0, 1500),
    items: (data.items || []).filter(Boolean).slice(0, 20),
    originalPrice: Number(data.originalPrice || 0),
    bundlePrice: Number(data.bundlePrice || 0),
    image: String(data.image || '').slice(0, 1000),
    active: Boolean(data.active),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'bundles', bundleId), { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'bundles', bundleId), { ...payload, createdAt: serverTimestamp() });
    }
    return bundleId;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeBundle(bundleId) {
  try {
    await deleteDoc(doc(db, 'bundles', bundleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bundles/${bundleId}`);
  }
}

export async function saveService(data, existingId = null) {
  const serviceId = existingId || generateId('srv');
  const path = `services/${serviceId}`;
  const payload = {
    serviceId,
    name: String(data.name || '').trim().slice(0, 140),
    category: data.category || 'Food Ordering',
    vendorId: data.vendorId,
    ownerUid: data.ownerUid,
    vendorName: String(data.vendorName || 'CampusKit Partner').slice(0, 120),
    description: String(data.description || '').trim().slice(0, 1500),
    price: Number(data.price || 0),
    priceUnit: String(data.priceUnit || 'per item').slice(0, 50),
    image: String(data.image || '').slice(0, 1000),
    availability: Boolean(data.availability),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'services', serviceId), { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'services', serviceId), { ...payload, createdAt: serverTimestamp() });
    }
    return serviceId;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeService(serviceId) {
  try {
    await deleteDoc(doc(db, 'services', serviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `services/${serviceId}`);
  }
}

export async function savePromotion(data, existingId = null) {
  const promoId = existingId || generateId('prm');
  const path = `promotions/${promoId}`;
  const payload = {
    promoId,
    code: String(data.code || '').trim().toUpperCase().slice(0, 32),
    title: String(data.title || '').trim().slice(0, 120),
    description: String(data.description || '').trim().slice(0, 400),
    discountPercent: Number(data.discountPercent || 10),
    bannerText: String(data.bannerText || '').trim().slice(0, 200),
    active: Boolean(data.active),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'promotions', promoId), payload);
    } else {
      await setDoc(doc(db, 'promotions', promoId), { ...payload, createdAt: serverTimestamp() });
    }
    return promoId;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removePromotion(promoId) {
  try {
    await deleteDoc(doc(db, 'promotions', promoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `promotions/${promoId}`);
  }
}

export async function saveAnnouncement(data) {
  const announcementId = generateId('ann');
  try {
    await setDoc(doc(db, 'announcements', announcementId), {
      announcementId,
      title: String(data.title || '').trim().slice(0, 140),
      message: String(data.message || '').trim().slice(0, 800),
      audience: data.audience || 'all',
      active: Boolean(data.active ?? true),
      createdAt: serverTimestamp(),
    });
    return announcementId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${announcementId}`);
  }
}

export async function removeAnnouncement(announcementId) {
  try {
    await deleteDoc(doc(db, 'announcements', announcementId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${announcementId}`);
  }
}

export async function saveCategory(data) {
  const categoryId = generateId('cat');
  try {
    await setDoc(doc(db, 'categories', categoryId), {
      categoryId,
      name: String(data.name || '').trim().slice(0, 80),
      type: data.type || 'product',
      description: String(data.description || '').trim().slice(0, 300),
      active: true,
      createdAt: serverTimestamp(),
    });
    return categoryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `categories/${categoryId}`);
  }
}

export async function removeCategory(categoryId) {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

// ==================== REVIEWS, SUPPORT, NEWSLETTER ====================
export async function submitReview({ studentId, studentName, targetType, targetId, rating, comment }) {
  const reviewId = generateId('rev');
  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      reviewId,
      studentId,
      studentName: String(studentName || 'Student').slice(0, 100),
      targetType,
      targetId,
      rating: Number(rating),
      comment: String(comment || '').trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });
    return reviewId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
  }
}

export async function createSupportTicket({ studentId, studentName, studentEmail, subject, description }) {
  const ticketId = generateId('tkt');
  try {
    await setDoc(doc(db, 'supportTickets', ticketId), {
      ticketId,
      studentId,
      studentName: String(studentName || '').slice(0, 100),
      studentEmail: String(studentEmail || '').slice(0, 160),
      subject: String(subject || '').trim().slice(0, 160),
      description: String(description || '').trim().slice(0, 2000),
      status: 'Open',
      adminReply: '',
      createdAt: serverTimestamp(),
    });
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `supportTickets/${ticketId}`);
  }
}

export async function updateSupportTicket(ticketId, updates) {
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${ticketId}`);
  }
}

export async function subscribeNewsletter(email) {
  const subId = generateId('sub');
  try {
    await setDoc(doc(db, 'newsletterSubscribers', subId), {
      email: String(email || '').trim().toLowerCase().slice(0, 160),
      createdAt: serverTimestamp(),
    });
    return subId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `newsletterSubscribers/${subId}`);
  }
}

// ==================== CART & WISHLIST PERSISTENCE ====================
export async function syncCartToFirestore(uid, items) {
  try {
    await setDoc(doc(db, 'carts', uid), {
      userId: uid,
      items: items.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `carts/${uid}`);
  }
}

export async function fetchCartFromFirestore(uid) {
  try {
    const snap = await getDoc(doc(db, 'carts', uid));
    return snap.exists() ? snap.data().items || [] : [];
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `carts/${uid}`);
  }
}

export async function syncWishlistToFirestore(uid, items) {
  try {
    await setDoc(doc(db, 'wishlists', uid), {
      userId: uid,
      items: items.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `wishlists/${uid}`);
  }
}

export async function fetchWishlistFromFirestore(uid) {
  try {
    const snap = await getDoc(doc(db, 'wishlists', uid));
    return snap.exists() ? snap.data().items || [] : [];
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `wishlists/${uid}`);
  }
}

// ==================== QUERY HELPERS ====================
export { orderBy, where };
