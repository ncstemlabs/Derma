import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Camera, ClipboardPaste, ImagePlus, Lock, X } from 'lucide-react';
import { isValidDateKey } from '../../lib/dates';
import type { AddPhotoInput } from '../../hooks/usePhotos';
import { useDerma } from '../../state/DermaContext';
import { Modal } from '../ui/Modal';

interface PhotoFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (input: AddPhotoInput) => Promise<void>;
}

interface PhotoErrors {
  file?: string;
  date?: string;
  caption?: string;
  form?: string;
}

interface ClipboardImageItem {
  types: string[];
  getType: (type: string) => Promise<Blob>;
}

const MAX_PHOTO_BYTES = 25 * 1024 * 1024;

export function PhotoFormModal({ open, onClose, onSave }: PhotoFormModalProps) {
  const { todayKey } = useDerma();
  const [date, setDate] = useState(todayKey);
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<PhotoErrors>({});
  const [pasteHint, setPasteHint] = useState('');
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const libraryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setDate(todayKey);
      setCaption('');
      setFile(null);
      setPreviewUrl(null);
      setErrors({});
      setSaving(false);
      setDragging(false);
      setPasteHint('');
    } else {
      setFile(null);
      setPreviewUrl(null);
      setDragging(false);
      setPasteHint('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Release the preview URL when it changes or the dialog unmounts.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const clearError = (key: keyof PhotoErrors) => {
    setErrors((previous) => {
      if (!previous[key]) return previous;
      return { ...previous, [key]: undefined, form: undefined };
    });
  };

  const acceptFile = (candidate: File | null | undefined) => {
    if (!candidate) return;
    if (!candidate.type.startsWith('image/')) {
      setErrors((previous) => ({
        ...previous,
        file: 'Choose an image file, such as JPG, PNG, or WebP.',
      }));
      return;
    }
    if (candidate.size > MAX_PHOTO_BYTES) {
      setErrors((previous) => ({ ...previous, file: 'Choose an image smaller than 25 MB.' }));
      return;
    }
    const url = URL.createObjectURL(candidate);
    setFile(candidate);
    setPreviewUrl(url);
    setPasteHint('');
    setErrors((previous) => ({ ...previous, file: undefined, form: undefined }));
  };

  // Pasting an image anywhere while the dialog is open adds it as the photo.
  useEffect(() => {
    if (!open) return undefined;
    const handlePaste = (event: ClipboardEvent) => {
      if (saving) return;
      const files: File[] = [];
      if (event.clipboardData?.files) {
        files.push(...Array.from(event.clipboardData.files));
      }
      if (event.clipboardData?.items) {
        for (const item of Array.from(event.clipboardData.items)) {
          if (item.kind === 'file' && item.type.startsWith('image/')) {
            const pasted = item.getAsFile();
            if (pasted) files.push(pasted);
          }
        }
      }
      const image = files.find((candidate) => candidate.type.startsWith('image/'));
      if (!image) return;
      event.preventDefault();
      acceptFile(image);
    };
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
    // acceptFile only uses state setters, so the latest open/saving values are enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, saving]);

  const openPicker = (input: HTMLInputElement | null) => {
    if (saving || !input) return;
    input.value = '';
    input.click();
  };

  const handlePasteButton = async () => {
    if (saving) return;
    setPasteHint('');
    const clipboard = navigator.clipboard as
      | (Clipboard & { read?: () => Promise<ClipboardImageItem[]> })
      | undefined;
    if (!clipboard || typeof clipboard.read !== 'function') {
      setPasteHint('Press Ctrl+V (or ⌘V) to paste a copied photo.');
      return;
    }
    try {
      const items = await clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((type) => type.startsWith('image/'));
        if (!imageType) continue;
        const blob = await item.getType(imageType);
        const extension = imageType.split('/')[1]?.split('+')[0] || 'png';
        acceptFile(new File([blob], `pasted-photo.${extension}`, { type: imageType }));
        return;
      }
      setPasteHint('No image found on the clipboard. Copy a photo, then press Ctrl+V (or ⌘V).');
    } catch {
      setPasteHint('Press Ctrl+V (or ⌘V) to paste a copied photo.');
    }
  };

  const removePhoto = () => {
    setFile(null);
    setPreviewUrl(null);
    setPasteHint('');
    setErrors((previous) => ({ ...previous, file: undefined, form: undefined }));
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (saving) return;
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) acceptFile(dropped);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: PhotoErrors = {};

    if (!file) nextErrors.file = 'Add a photo to continue.';
    if (!isValidDateKey(date)) {
      nextErrors.date = 'Choose a valid date.';
    } else if (date > todayKey) {
      nextErrors.date = 'Choose today or an earlier date.';
    }
    if (caption.trim().length > 100) {
      nextErrors.caption = 'Keep captions to 100 characters or fewer.';
    }

    if (Object.keys(nextErrors).length > 0 || !file) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      await onSave({ file, date, caption: caption.trim() });
      onClose();
    } catch (error) {
      setErrors({
        form: error instanceof Error ? error.message : 'Could not save this photo. Try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      title="Add a progress photo"
      description="Take a photo now, choose one from your library, or paste a copied image. It stays private in this browser."
      size="md"
    >
      <form className="product-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <span className="field-label">
            Photo <span className="field-required">Required</span>
          </span>

          <input
            ref={cameraInputRef}
            id="photo-camera-input"
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            tabIndex={-1}
            onChange={(event) => {
              acceptFile(event.target.files?.[0]);
              event.target.value = '';
            }}
            disabled={saving}
          />
          <input
            ref={libraryInputRef}
            id="photo-file-input"
            type="file"
            accept="image/*"
            hidden
            tabIndex={-1}
            onChange={(event) => {
              acceptFile(event.target.files?.[0]);
              event.target.value = '';
            }}
            disabled={saving}
          />

          <div
            className={`photo-dropzone ${dragging ? 'is-dragging' : ''} ${
              previewUrl ? 'has-preview' : ''
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              if (!saving) setDragging(true);
            }}
            onDragEnter={(event) => {
              event.preventDefault();
              if (!saving) setDragging(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              setDragging(false);
            }}
            onDrop={handleDrop}
          >
            {previewUrl ? (
              <img className="photo-preview" src={previewUrl} alt="Selected photo preview" />
            ) : (
              <div className="photo-dropzone-empty">
                <span className="photo-dropzone-icon" aria-hidden="true">
                  <Camera size={26} strokeWidth={1.8} />
                </span>
                <span className="photo-dropzone-title">Add a photo for your own reference</span>
                <span className="photo-dropzone-hint">
                  Take one now, choose from your library, paste, or drop an image here.
                </span>
              </div>
            )}
            {dragging ? (
              <span className="photo-dropzone-drop" aria-hidden="true">
                Drop photo here
              </span>
            ) : null}
          </div>

          <div className="photo-source-actions" role="group" aria-label="Photo source">
            <button
              type="button"
              className="photo-source-btn photo-source-btn--primary"
              onClick={() => openPicker(cameraInputRef.current)}
              disabled={saving}
            >
              <Camera size={17} aria-hidden="true" />
              Take photo
            </button>
            <button
              type="button"
              className="photo-source-btn"
              onClick={() => openPicker(libraryInputRef.current)}
              disabled={saving}
            >
              <ImagePlus size={17} aria-hidden="true" />
              Choose from library
            </button>
            <button
              type="button"
              className="photo-source-btn"
              onClick={() => {
                void handlePasteButton();
              }}
              disabled={saving}
            >
              <ClipboardPaste size={17} aria-hidden="true" />
              Paste photo
            </button>
            {previewUrl ? (
              <button
                type="button"
                className="photo-source-btn photo-source-btn--remove"
                onClick={removePhoto}
                disabled={saving}
              >
                <X size={17} aria-hidden="true" />
                Remove
              </button>
            ) : null}
          </div>

          {pasteHint ? (
            <p className="photo-paste-hint" role="status">
              {pasteHint}
            </p>
          ) : null}

          {errors.file ? (
            <p id="photo-file-error" className="field-error" role="alert">
              {errors.file}
            </p>
          ) : (
            <p id="photo-file-help" className="field-help">
              JPG, PNG, or WebP · up to 25 MB. Photos are resized and stored only in this browser.
            </p>
          )}
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="photo-date">
              Date
            </label>
            <input
              id="photo-date"
              className={`input ${errors.date ? 'has-error' : ''}`}
              type="date"
              value={date}
              max={todayKey}
              onChange={(event) => {
                setDate(event.target.value);
                clearError('date');
              }}
              disabled={saving}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'photo-date-error' : undefined}
            />
            {errors.date ? (
              <p id="photo-date-error" className="field-error" role="alert">
                {errors.date}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="photo-caption">
              Caption <span className="field-optional">Optional</span>
            </label>
            <input
              id="photo-caption"
              className={`input ${errors.caption ? 'has-error' : ''}`}
              type="text"
              value={caption}
              onChange={(event) => {
                setCaption(event.target.value);
                clearError('caption');
              }}
              placeholder="e.g. Week 4 check-in"
              maxLength={100}
              autoComplete="off"
              disabled={saving}
              aria-invalid={Boolean(errors.caption)}
            />
            {errors.caption ? (
              <p className="field-error" role="alert">
                {errors.caption}
              </p>
            ) : null}
          </div>
        </div>

        <p className="privacy-inline">
          <Lock size={14} aria-hidden="true" />
          Stored only in this browser. You can delete it at any time.
        </p>

        {errors.form ? (
          <p className="form-error" role="alert">
            {errors.form}
          </p>
        ) : null}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving photo…' : 'Save photo'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
