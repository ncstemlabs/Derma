import type { StoredPhoto } from './types';

const DB_NAME = 'derma-photos';
const DB_VERSION = 1;
const STORE_NAME = 'photos';
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_DIMENSION = 1800;

function openPhotoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support local photo storage.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open photo storage.'));
    request.onblocked = () => reject(new Error('Photo storage is busy. Close other Derma tabs and try again.'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Photo storage request failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('Photo storage request was cancelled.'));
  });
}

export async function getAllPhotos(): Promise<StoredPhoto[]> {
  const db = await openPhotoDb();
  try {
    return await new Promise<StoredPhoto[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => {
        const photos = (request.result as StoredPhoto[])
          .filter((photo) => photo && typeof photo.id === 'string' && photo.blob instanceof Blob)
          .sort((a, b) => {
            if (a.date === b.date) return b.createdAt.localeCompare(a.createdAt);
            return b.date.localeCompare(a.date);
          });
        resolve(photos);
      };
      request.onerror = () => reject(request.error ?? new Error('Could not read photos.'));
    });
  } finally {
    db.close();
  }
}

export async function savePhoto(photo: StoredPhoto): Promise<void> {
  const db = await openPhotoDb();
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(photo);
    await transactionDone(tx);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      throw new Error('Your browser storage is full. Delete a photo and try again.');
    }
    throw error instanceof Error ? error : new Error('Could not save this photo.');
  } finally {
    db.close();
  }
}

export async function deletePhotoFromDb(id: string): Promise<void> {
  const db = await openPhotoDb();
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function clearPhotoDb(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openPhotoDb();
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    await transactionDone(tx);
  } catch {
    // If the store cannot be cleared, deleting the database is the fallback.
    try {
      db.close();
    } catch {
      // Ignore close errors before deleting.
    }
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase(DB_NAME);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    });
    return;
  }
  db.close();
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This image could not be read. Try a JPG, PNG, or WebP file.'));
    };
    image.src = url;
  });
}

/**
 * Validates a photo and creates a browser-friendly JPEG copy. Photos are
 * scaled down so weekly progress photos do not fill up local storage.
 */
export async function preparePhoto(
  file: File,
): Promise<{ blob: Blob; width: number; height: number }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose an image file, such as a JPG, PNG, or WebP.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Choose an image smaller than 25 MB.');
  }

  const image = await loadImageElement(file);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  if (!sourceWidth || !sourceHeight) {
    throw new Error('This image could not be read. Try another photo.');
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Your browser could not prepare this photo.');
  }
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Your browser could not prepare this photo.'));
      },
      'image/jpeg',
      0.86,
    );
  });

  return { blob, width, height };
}
