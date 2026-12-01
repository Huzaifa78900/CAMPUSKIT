import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from './config.js';
import { OperationType, handleFirestoreError } from './errors.js';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function sanitizeName(rawName, fallbackEmail = '') {
  const cleaned = String(rawName || '').trim();
  if (cleaned.length >= 2) return cleaned.slice(0, 100);
  const emailPrefix = String(fallbackEmail || '').split('@')[0]?.trim();
  if (emailPrefix && emailPrefix.length >= 2) return emailPrefix.slice(0, 100);
  return 'CampusKit Student';
}

export async function ensureUserProfile(firebaseUser, extra = {}) {
  if (!firebaseUser) return null;
  const userPath = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const hasExtraUpdates = Boolean(
    extra.fullName || extra.university || extra.studentId || extra.phone || extra.profileImage
  );

  if (snap && snap.exists()) {
    const existing = snap.data();
    if (hasExtraUpdates) {
      const mergedUpdates = {
        fullName: sanitizeName(extra.fullName || existing.fullName, firebaseUser.email),
        phone: String(extra.phone ?? existing.phone ?? '').slice(0, 30),
        university: String(extra.university ?? existing.university ?? '').slice(0, 150),
        studentId: String(extra.studentId ?? existing.studentId ?? '').slice(0, 60),
        profileImage: String(extra.profileImage || existing.profileImage || '').slice(0, 1000),
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(userRef, mergedUpdates);
        return { ...existing, ...mergedUpdates };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    }
    return existing;
  }

  const safeEmail = String(firebaseUser.email || extra.email || 'student@campuskit.app')
    .trim()
    .slice(0, 160);

  const profilePayload = {
    uid: firebaseUser.uid,
    fullName: sanitizeName(extra.fullName || firebaseUser.displayName, safeEmail),
    email: safeEmail.length >= 3 ? safeEmail : 'student@campuskit.app',
    phone: String(extra.phone || '').trim().slice(0, 30),
    university: String(extra.university || '').trim().slice(0, 150),
    studentId: String(extra.studentId || '').trim().slice(0, 60),
    profileImage: String(extra.profileImage || firebaseUser.photoURL || '').slice(0, 1000),
    role: 'student',
    accountStatus: 'active',
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, profilePayload);
    return profilePayload;
  } catch (error) {
    // Handle race condition if AuthContext created the doc milliseconds before registerStudent
    try {
      const retrySnap = await getDoc(userRef);
      if (retrySnap.exists()) {
        if (hasExtraUpdates) {
          const merged = {
            fullName: profilePayload.fullName,
            phone: profilePayload.phone,
            university: profilePayload.university,
            studentId: profilePayload.studentId,
            profileImage: profilePayload.profileImage,
            updatedAt: serverTimestamp(),
          };
          await updateDoc(userRef, merged);
          return { ...retrySnap.data(), ...merged };
        }
        return retrySnap.data();
      }
    } catch {
      // Fall through to structured error handler
    }
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }
}

export async function registerStudent({
  fullName,
  email,
  password,
  university,
  studentId = '',
  phone = '',
  profileImage = '',
}) {
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch {
    // Non-blocking fallback when third-party storage persistence is restricted in iframe
  }

  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);

  try {
    await updateProfile(credential.user, {
      displayName: fullName.trim(),
      photoURL: profileImage || null,
    });
  } catch {
    // Non-blocking profile display name sync
  }

  try {
    await sendEmailVerification(credential.user);
  } catch {
    // Non-blocking if verification email throttled
  }

  await ensureUserProfile(credential.user, {
    fullName: fullName.trim(),
    university: university.trim(),
    studentId: studentId.trim(),
    phone: phone.trim(),
    profileImage,
  });

  return credential.user;
}

export async function loginWithEmail(email, password, rememberMe = true) {
  try {
    await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
  } catch {
    // Non-blocking fallback for restricted iframe storage environments
  }
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  await ensureUserProfile(credential.user);
  return credential.user;
}

export async function loginWithGoogle() {
  try {
    await setPersistence(auth, browserLocalPersistence);
  } catch {
    // Non-blocking fallback for restricted iframe storage environments
  }
  const credential = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(credential.user);
  return credential.user;
}

export async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail() {
  if (auth.currentUser && !auth.currentUser.emailVerified) {
    await sendEmailVerification(auth.currentUser);
  }
}

export async function logoutUser() {
  await signOut(auth);
}
