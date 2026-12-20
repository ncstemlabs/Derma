import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  Lock,
  Maximize2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { EntryFormModal } from '../components/journal/EntryFormModal';
import { PhotoFormModal } from '../components/journal/PhotoFormModal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/Illustrations';
import { PageHeader } from '../components/ui/PageHeader';
import { useToast } from '../components/ui/Toast';
import { usePhotos, type AddPhotoInput } from '../hooks/usePhotos';
import {
  formatLongDate,
  formatMediumDate,
  formatShortDate,
  fromDateKey,
} from '../lib/dates';
import type { JournalEntry, StoredPhoto } from '../lib/types';
import { useDerma } from '../state/DermaContext';

type JournalTab = 'notes' | 'photos';

interface PhotoLightboxProps {
  photo: StoredPhoto;
  photos: StoredPhoto[];
  urls: Record<string, string>;
  onClose: () => void;
  onSelect: (photo: StoredPhoto) => void;
  onDelete: (photo: StoredPhoto) => void;
}

function PhotoLightbox({ photo, photos, urls, onClose, onSelect, onDelete }: PhotoLightboxProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const index = photos.findIndex((item) => item.id === photo.id);
  const hasMultiple = photos.length > 1;
  const previousPhoto = hasMultiple
    ? photos[(index - 1 + photos.length) % photos.length]
    : null;
  const nextPhoto = hasMultiple ? photos[(index + 1) % photos.length] : null;

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 60);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowLeft' && previousPhoto) {
        event.preventDefault();
        onSelect(previousPhoto);
        return;
      }
      if (event.key === 'ArrowRight' && nextPhoto) {
        event.preventDefault();
        onSelect(nextPhoto);
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>('button:not([disabled])'),
      ).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [nextPhoto, onClose, onSelect, previousPhoto]);

  return createPortal(
    <div
      className="photo-lightbox-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="photo-lightbox"
        role="dialog"
        aria-modal="true"
        aria-label={`Progress photo from ${formatLongDate(photo.date)}`}
        tabIndex={-1}
      >
        <header className="photo-lightbox-top">
          <div className="photo-lightbox-heading">
            <span className="eyebrow photo-lightbox-eyebrow">Progress photo</span>
            <strong>{formatLongDate(photo.date)}</strong>
          </div>
          <div className="photo-lightbox-top-actions">
            <button
              type="button"
              className="lightbox-btn lightbox-btn--danger"
              onClick={() => onDelete(photo)}
              aria-label="Delete this photo"
              title="Delete photo"
            >
              <Trash2 size={17} aria-hidden="true" />
            </button>
            <button
              ref={closeRef}
              type="button"
              className="lightbox-btn"
              onClick={onClose}
              aria-label="Close photo viewer"
              title="Close"
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="photo-lightbox-stage">
          {hasMultiple && previousPhoto ? (
            <button
              type="button"
              className="photo-lightbox-nav photo-lightbox-nav--prev"
              onClick={() => onSelect(previousPhoto)}
              aria-label="Previous photo"
            >
              <ChevronLeft size={24} aria-hidden="true" />
            </button>
          ) : null}
          <figure className="photo-lightbox-figure">
            <img
              src={urls[photo.id]}
              alt={`Progress photo from ${formatLongDate(photo.date)}${
                photo.caption ? `: ${photo.caption}` : ''
              }`}
            />
            <figcaption className="photo-lightbox-caption">
              <span className="photo-lightbox-date">{formatShortDate(photo.date)}</span>
              {photo.caption ? (
                <span className="photo-lightbox-text">{photo.caption}</span>
              ) : null}
              {hasMultiple ? (
                <span className="photo-lightbox-count">
                  {Math.max(index + 1, 1)} of {photos.length}
                </span>
              ) : null}
            </figcaption>
          </figure>
          {hasMultiple && nextPhoto ? (
            <button
              type="button"
              className="photo-lightbox-nav photo-lightbox-nav--next"
              onClick={() => onSelect(nextPhoto)}
              aria-label="Next photo"
            >
              <ChevronRight size={24} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <p className="photo-lightbox-foot">
          <Lock size={13} aria-hidden="true" />
          Stored only in this browser. Not scored or analyzed.
        </p>
      </div>
    </div>,
    document.body,
  );
}

export function Journal() {
  const { state, todayKey, deleteJournalEntry } = useDerma();
  const { pushToast } = useToast();
  const { photos, urls, loading, loadError, addPhoto, deletePhoto } = usePhotos();

  const [tab, setTab] = useState<JournalTab>('notes');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<JournalEntry | null>(null);

  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState<StoredPhoto | null>(null);
  const [deletingPhoto, setDeletingPhoto] = useState<StoredPhoto | null>(null);
  const [deletingPhotoBusy, setDeletingPhotoBusy] = useState(false);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');

  const sortedEntries = useMemo(() => {
    return [...state.journal].sort((a, b) => {
      const byDate = a.date.localeCompare(b.date);
      if (byDate !== 0) return sortOrder === 'asc' ? byDate : -byDate;
      const byCreated = a.createdAt.localeCompare(b.createdAt);
      return sortOrder === 'asc' ? byCreated : -byCreated;
    });
  }, [state.journal, sortOrder]);

  const ascendingPhotos = useMemo(() => {
    return [...photos].sort((a, b) => {
      if (a.date === b.date) return a.createdAt.localeCompare(b.createdAt);
      return a.date.localeCompare(b.date);
    });
  }, [photos]);

  useEffect(() => {
    if (ascendingPhotos.length < 2) {
      setCompareA('');
      setCompareB('');
      return;
    }
    setCompareA((previous) =>
      ascendingPhotos.some((photo) => photo.id === previous)
        ? previous
        : ascendingPhotos[0].id,
    );
    setCompareB((previous) =>
      ascendingPhotos.some((photo) => photo.id === previous)
        ? previous
        : ascendingPhotos[ascendingPhotos.length - 1].id,
    );
  }, [ascendingPhotos]);

  const photoA = ascendingPhotos.find((photo) => photo.id === compareA) ?? null;
  const photoB = ascendingPhotos.find((photo) => photo.id === compareB) ?? null;

  const changeCompareA = (value: string) => {
    if (value === compareB) setCompareB(compareA);
    setCompareA(value);
  };

  const changeCompareB = (value: string) => {
    if (value === compareA) setCompareA(compareB);
    setCompareB(value);
  };

  const openNewEntry = () => {
    setEditingEntry(null);
    setEntryModalOpen(true);
  };

  const openEditEntry = (entry: JournalEntry) => {
    setEditingEntry(entry);
    setEntryModalOpen(true);
  };

  const closeEntryModal = () => {
    setEntryModalOpen(false);
    setEditingEntry(null);
  };

  const confirmDeleteEntry = () => {
    if (!deletingEntry) return;
    deleteJournalEntry(deletingEntry.id);
    setDeletingEntry(null);
    pushToast('Journal entry deleted', { tone: 'info' });
  };

  const handleAddPhoto = async (input: AddPhotoInput) => {
    const saved = await addPhoto(input);
    pushToast('Photo saved privately', {
      tone: 'success',
      detail: formatMediumDate(saved.date),
    });
  };

  const confirmDeletePhoto = async () => {
    if (!deletingPhoto) return;
    const target = deletingPhoto;
    setDeletingPhotoBusy(true);
    try {
      await deletePhoto(target.id);
      pushToast('Photo deleted', { tone: 'info', detail: formatMediumDate(target.date) });
      setViewingPhoto((current) => (current?.id === target.id ? null : current));
      setDeletingPhoto(null);
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Could not delete this photo.', {
        tone: 'error',
      });
    } finally {
      setDeletingPhotoBusy(false);
    }
  };

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next: JournalTab = tab === 'notes' ? 'photos' : 'notes';
    setTab(next);
    window.setTimeout(() => document.getElementById(`journal-${next}-tab`)?.focus(), 0);
  };

  const photoOptionLabel = (photo: StoredPhoto) =>
    `${formatShortDate(photo.date)}${photo.caption ? ` · ${photo.caption}` : ''}`;

  const compareItems = [
    { tag: 'Photo A', photo: photoA },
    { tag: 'Photo B', photo: photoB },
  ];

  return (
    <div className="journal-page">
      <PageHeader
        eyebrow="Journal"
        title="A quiet record of your care."
        subtitle="Notes and photos for your eyes only. There is no scoring here — just your own observations, kept over time."
        actions={
          <span className="pill pill--privacy">
            <Lock size={13} aria-hidden="true" />
            Private on this device
          </span>
        }
      />

      <div className="journal-toolbar">
        <div className="journal-tabs" role="tablist" aria-label="Journal sections">
          <button
            id="journal-notes-tab"
            type="button"
            role="tab"
            aria-selected={tab === 'notes'}
            aria-controls="journal-notes-panel"
            tabIndex={tab === 'notes' ? 0 : -1}
            className={`journal-tab ${tab === 'notes' ? 'is-active' : ''}`}
            onClick={() => setTab('notes')}
            onKeyDown={handleTabKeyDown}
          >
            <BookOpen size={16} aria-hidden="true" />
            Notes
            <span className="journal-tab-count">{state.journal.length}</span>
          </button>
          <button
            id="journal-photos-tab"
            type="button"
            role="tab"
            aria-selected={tab === 'photos'}
            aria-controls="journal-photos-panel"
            tabIndex={tab === 'photos' ? 0 : -1}
            className={`journal-tab ${tab === 'photos' ? 'is-active' : ''}`}
            onClick={() => setTab('photos')}
            onKeyDown={handleTabKeyDown}
          >
            <Camera size={16} aria-hidden="true" />
            Progress photos
            <span className="journal-tab-count">{loading ? '…' : photos.length}</span>
          </button>
        </div>

        <div className="journal-toolbar-actions">
          {tab === 'notes' ? (
            <>
              {state.journal.length > 0 ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    setSortOrder((current) => (current === 'desc' ? 'asc' : 'desc'))
                  }
                  title="Change the order of entries"
                >
                  {sortOrder === 'desc' ? (
                    <ArrowDown size={15} aria-hidden="true" />
                  ) : (
                    <ArrowUp size={15} aria-hidden="true" />
                  )}
                  {sortOrder === 'desc' ? 'Newest first' : 'Oldest first'}
                </button>
              ) : null}
              <button type="button" className="btn btn-primary btn-sm" onClick={openNewEntry}>
                <Plus size={15} aria-hidden="true" />
                New entry
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setPhotoModalOpen(true)}
            >
              <Camera size={15} aria-hidden="true" />
              Add photo
            </button>
          )}
        </div>
      </div>

      {tab === 'notes' ? (
        <div
          id="journal-notes-panel"
          className="journal-panel"
          role="tabpanel"
          aria-labelledby="journal-notes-tab"
        >
          {sortedEntries.length === 0 ? (
            <div className="card">
              <EmptyState
                title="Your journal starts with a sentence."
                description="Note how your skin feels, what you changed, or simply how your routine is fitting into your day. Entries are private and stay on this device."
                action={
                  <button type="button" className="btn btn-primary btn-lg" onClick={openNewEntry}>
                    <Plus size={18} aria-hidden="true" />
                    Write an entry
                  </button>
                }
              />
            </div>
          ) : (
            <div className="journal-list">
              {sortedEntries.map((entry) => {
                const dateObj = fromDateKey(entry.date);
                const monthLabel = new Intl.DateTimeFormat('en-US', {
                  month: 'short',
                }).format(dateObj);
                const wasEdited = entry.updatedAt !== entry.createdAt;
                return (
                  <article key={entry.id} className="card journal-entry">
                    <div className="journal-date-block" aria-hidden="true">
                      <span>{monthLabel}</span>
                      <strong>{dateObj.getDate()}</strong>
                    </div>
                    <div className="journal-entry-main">
                      <header className="journal-entry-head">
                        <div className="journal-entry-heading">
                          <span className="journal-entry-date">
                            {entry.date === todayKey
                              ? `Today · ${formatLongDate(entry.date)}`
                              : formatLongDate(entry.date)}
                          </span>
                          {entry.title ? (
                            <h3 className="journal-entry-title">{entry.title}</h3>
                          ) : null}
                        </div>
                        <div className="journal-entry-actions">
                          <button
                            type="button"
                            className="icon-btn icon-btn--sm"
                            aria-label={`Edit entry from ${formatMediumDate(entry.date)}`}
                            title="Edit entry"
                            onClick={() => openEditEntry(entry)}
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn--sm icon-btn--danger"
                            aria-label={`Delete entry from ${formatMediumDate(entry.date)}`}
                            title="Delete entry"
                            onClick={() => setDeletingEntry(entry)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </header>
                      <p className="journal-entry-note">{entry.note}</p>
                      {wasEdited ? <span className="journal-entry-edited">Edited</span> : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div
          id="journal-photos-panel"
          className="journal-panel"
          role="tabpanel"
          aria-labelledby="journal-photos-tab"
        >
          <div className="disclaimer-card">
            <span className="disclaimer-icon" aria-hidden="true">
              <Info size={17} />
            </span>
            <p>
              <strong>A gentle reminder:</strong> Photos can look different from day to day
              because of lighting, angles, sleep, and many other factors. They are a personal
              keepsake for you — not a score, and not proof that a product works.
            </p>
          </div>

          {loading ? (
            <div className="card photos-state-card" role="status">
              <p>Loading your photos…</p>
            </div>
          ) : loadError ? (
            <div className="card photos-state-card">
              <p className="form-error" role="alert">
                {loadError}
              </p>
            </div>
          ) : photos.length === 0 ? (
            <div className="card">
              <EmptyState
                title="No progress photos yet."
                description="Take a photo now, choose one from your library, or paste a copied image. Once a week is plenty — or whenever you feel like it. Photos are optional, private, and never rated."
                action={
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={() => setPhotoModalOpen(true)}
                  >
                    <Camera size={18} aria-hidden="true" />
                    Add a photo
                  </button>
                }
              />
            </div>
          ) : (
            <>
              {photos.length >= 2 && photoA && photoB ? (
                <section className="card compare-card" aria-labelledby="compare-title">
                  <div className="card-head-row">
                    <div>
                      <span className="eyebrow">Side by side</span>
                      <h2 id="compare-title" className="section-title">
                        Compare two moments
                      </h2>
                    </div>
                    <span className="pill pill--privacy">
                      <Lock size={12} aria-hidden="true" />
                      Only you
                    </span>
                  </div>
                  <p className="compare-lead">
                    Choose any two photos to view them next to each other. Nothing is analyzed
                    or scored.
                  </p>

                  <div className="compare-selectors">
                    <div className="field">
                      <label className="field-label" htmlFor="compare-a">
                        Photo A
                      </label>
                      <div className="select-wrap">
                        <select
                          id="compare-a"
                          className="select"
                          value={compareA}
                          onChange={(event) => changeCompareA(event.target.value)}
                        >
                          {ascendingPhotos.map((photo) => (
                            <option key={photo.id} value={photo.id}>
                              {photoOptionLabel(photo)}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={16} className="select-chevron" aria-hidden="true" />
                      </div>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="compare-b">
                        Photo B
                      </label>
                      <div className="select-wrap">
                        <select
                          id="compare-b"
                          className="select"
                          value={compareB}
                          onChange={(event) => changeCompareB(event.target.value)}
                        >
                          {ascendingPhotos.map((photo) => (
                            <option key={photo.id} value={photo.id}>
                              {photoOptionLabel(photo)}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={16} className="select-chevron" aria-hidden="true" />
                      </div>
                    </div>
                  </div>

                  <div className="compare-grid">
                    {compareItems.map(({ tag, photo }) =>
                      photo ? (
                        <figure className="compare-figure" key={tag}>
                          <button
                            type="button"
                            className="compare-image-wrap compare-open"
                            onClick={() => setViewingPhoto(photo)}
                            aria-label={`View ${tag} larger: progress photo from ${formatLongDate(photo.date)}`}
                          >
                            <img
                              src={urls[photo.id]}
                              alt={`${tag}: progress photo from ${formatLongDate(photo.date)}${
                                photo.caption ? `, ${photo.caption}` : ''
                              }`}
                            />
                            <span className="photo-open-overlay" aria-hidden="true">
                              <Maximize2 size={15} />
                              View
                            </span>
                          </button>
                          <figcaption className="compare-caption">
                            <span className="compare-caption-tag">{tag}</span>
                            <strong>{formatLongDate(photo.date)}</strong>
                            {photo.caption ? <span>{photo.caption}</span> : null}
                          </figcaption>
                        </figure>
                      ) : null,
                    )}
                  </div>
                  <p className="compare-footnote">
                    <Lock size={13} aria-hidden="true" />
                    These photos are stored only in this browser and are not included in data
                    exports.
                  </p>
                </section>
              ) : (
                <div className="inline-note">
                  <Info size={15} aria-hidden="true" />
                  <span>
                    Add one more photo and a side-by-side comparison will appear here.
                  </span>
                </div>
              )}

              <section aria-labelledby="gallery-title">
                <div className="gallery-head">
                  <h2 id="gallery-title" className="section-title">
                    Your photo timeline
                  </h2>
                  <span className="pill pill--soft">
                    {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
                  </span>
                </div>
                <div className="photo-grid">
                  {photos.map((photo) => (
                    <article key={photo.id} className="photo-card">
                      <div className="photo-frame">
                        <button
                          type="button"
                          className="photo-open"
                          onClick={() => setViewingPhoto(photo)}
                          aria-label={`View photo from ${formatLongDate(photo.date)}${
                            photo.caption ? `: ${photo.caption}` : ''
                          }`}
                        >
                          <img
                            src={urls[photo.id]}
                            alt={`Progress photo from ${formatLongDate(photo.date)}${
                              photo.caption ? `: ${photo.caption}` : ''
                            }`}
                            loading="lazy"
                          />
                          <span className="photo-open-overlay" aria-hidden="true">
                            <Maximize2 size={15} />
                            View
                          </span>
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--sm icon-btn--danger photo-delete"
                          aria-label={`Delete photo from ${formatLongDate(photo.date)}`}
                          title="Delete photo"
                          onClick={() => setDeletingPhoto(photo)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="photo-meta">
                        <span className="photo-date">
                          {photo.date === todayKey
                            ? `Today · ${formatShortDate(photo.date)}`
                            : formatShortDate(photo.date)}
                        </span>
                        {photo.caption ? <p className="photo-caption">{photo.caption}</p> : null}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      )}

      <EntryFormModal open={entryModalOpen} onClose={closeEntryModal} entry={editingEntry} />
      <PhotoFormModal
        open={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        onSave={handleAddPhoto}
      />

      <ConfirmDialog
        open={Boolean(deletingEntry)}
        onClose={() => setDeletingEntry(null)}
        onConfirm={confirmDeleteEntry}
        title="Delete this journal entry?"
        description={
          <>
            This entry from{' '}
            <strong>
              {deletingEntry ? formatLongDate(deletingEntry.date) : ''}
            </strong>{' '}
            will be permanently removed from this device. Your routine history and photos are not
            affected.
          </>
        }
        confirmLabel="Delete entry"
      />

      <ConfirmDialog
        open={Boolean(deletingPhoto)}
        onClose={() => {
          if (!deletingPhotoBusy) setDeletingPhoto(null);
        }}
        onConfirm={() => {
          void confirmDeletePhoto();
        }}
        title="Delete this photo?"
        description={
          <>
            The photo from{' '}
            <strong>{deletingPhoto ? formatLongDate(deletingPhoto.date) : ''}</strong> will be
            permanently removed from this browser. This cannot be undone.
          </>
        }
        confirmLabel="Delete photo"
        busy={deletingPhotoBusy}
      />

      {viewingPhoto && photos.some((photo) => photo.id === viewingPhoto.id) && urls[viewingPhoto.id] ? (
        <PhotoLightbox
          photo={viewingPhoto}
          photos={photos}
          urls={urls}
          onClose={() => setViewingPhoto(null)}
          onSelect={setViewingPhoto}
          onDelete={(photo) => {
            setViewingPhoto(null);
            setDeletingPhoto(photo);
          }}
        />
      ) : null}
    </div>
  );
}
