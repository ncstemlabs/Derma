import { useCallback, useEffect, useRef, useState } from 'react';
import { createId } from '../lib/catalog';
import {
  deletePhotoFromDb,
  getAllPhotos,
  preparePhoto,
  savePhoto,
} from '../lib/photos';
import type { StoredPhoto } from '../lib/types';

export interface AddPhotoInput {
  file: File;
  date: string;
  caption: string;
}

function sortPhotos(photos: StoredPhoto[]): StoredPhoto[] {
  return [...photos].sort((a, b) => {
    if (a.date === b.date) return b.createdAt.localeCompare(a.createdAt);
    return b.date.localeCompare(a.date);
  });
}

export function usePhotos() {
  const [photos, setPhotos] = useState<StoredPhoto[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const urlsRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    let cancelled = false;
    const urlMap = urlsRef.current;

    const load = async () => {
      try {
        const stored = await getAllPhotos();
        if (cancelled) return;
        const nextUrls: Record<string, string> = {};
        for (const photo of stored) {
          const url = URL.createObjectURL(photo.blob);
          urlMap.set(photo.id, url);
          nextUrls[photo.id] = url;
        }
        setPhotos(stored);
        setUrls(nextUrls);
        setLoadError(null);
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Progress photos could not be loaded from this browser.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
      urlMap.forEach((url) => URL.revokeObjectURL(url));
      urlMap.clear();
    };
  }, []);

  const addPhoto = useCallback(async (input: AddPhotoInput): Promise<StoredPhoto> => {
    const prepared = await preparePhoto(input.file);
    const photo: StoredPhoto = {
      id: createId('photo'),
      date: input.date,
      caption: input.caption.trim().slice(0, 100),
      blob: prepared.blob,
      createdAt: new Date().toISOString(),
      width: prepared.width,
      height: prepared.height,
    };
    await savePhoto(photo);
    const url = URL.createObjectURL(photo.blob);
    urlsRef.current.set(photo.id, url);
    setPhotos((current) => sortPhotos([photo, ...current]));
    setUrls((current) => ({ ...current, [photo.id]: url }));
    setLoadError(null);
    return photo;
  }, []);

  const deletePhoto = useCallback(async (id: string): Promise<void> => {
    await deletePhotoFromDb(id);
    const url = urlsRef.current.get(id);
    if (url) {
      URL.revokeObjectURL(url);
      urlsRef.current.delete(id);
    }
    setPhotos((current) => current.filter((photo) => photo.id !== id));
    setUrls((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);

  return { photos, urls, loading, loadError, addPhoto, deletePhoto };
}
