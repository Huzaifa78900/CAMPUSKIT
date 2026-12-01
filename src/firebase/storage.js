import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './config.js';

export async function uploadFileToStorage(file, folder = 'uploads') {
  if (!file) return '';
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  const snapshot = await uploadBytes(storageRef, file, {
    contentType: file.type || 'application/octet-stream',
  });
  const url = await getDownloadURL(snapshot.ref);
  return { url, storagePath };
}
