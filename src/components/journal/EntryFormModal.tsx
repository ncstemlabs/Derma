import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { isValidDateKey } from '../../lib/dates';
import type { JournalEntry } from '../../lib/types';
import { useDerma } from '../../state/DermaContext';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';

interface EntryFormModalProps {
  open: boolean;
  onClose: () => void;
  entry: JournalEntry | null;
}

interface EntryErrors {
  date?: string;
  title?: string;
  note?: string;
  form?: string;
}

const NOTE_LIMIT = 2000;

const ENTRY_PROMPTS = [
  'Today my skin feels…',
  'One thing I noticed…',
  'What I want to remember…',
];

export function EntryFormModal({ open, onClose, entry }: EntryFormModalProps) {
  const { todayKey, addJournalEntry, updateJournalEntry } = useDerma();
  const { pushToast } = useToast();
  const noteRef = useRef<HTMLTextAreaElement>(null);

  const [date, setDate] = useState(todayKey);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<EntryErrors>({});

  useEffect(() => {
    if (!open) return;
    setDate(entry?.date ?? todayKey);
    setTitle(entry?.title ?? '');
    setNote(entry?.note ?? '');
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entry?.id]);

  const clearError = (key: keyof EntryErrors) => {
    setErrors((previous) => {
      if (!previous[key]) return previous;
      return { ...previous, [key]: undefined };
    });
  };

  const addPrompt = (prompt: string) => {
    setNote((previous) => {
      const trimmed = previous.trimEnd();
      const next = trimmed ? `${trimmed}\n${prompt} ` : `${prompt} `;
      return next.slice(0, NOTE_LIMIT);
    });
    clearError('note');
    window.setTimeout(() => {
      const textarea = noteRef.current;
      if (!textarea) return;
      textarea.focus();
      const end = textarea.value.length;
      textarea.setSelectionRange(end, end);
    }, 0);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: EntryErrors = {};
    const trimmedNote = note.trim();
    const trimmedTitle = title.trim();

    if (!isValidDateKey(date)) {
      nextErrors.date = 'Choose a valid date.';
    } else if (date > todayKey) {
      nextErrors.date = 'Choose today or an earlier date.';
    }
    if (trimmedTitle.length > 80) nextErrors.title = 'Keep the title to 80 characters or fewer.';
    if (!trimmedNote) nextErrors.note = 'Write a few words before saving.';
    if (trimmedNote.length > NOTE_LIMIT) {
      nextErrors.note = `Keep entries to ${NOTE_LIMIT} characters or fewer.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const input = { date, title: trimmedTitle, note: trimmedNote };
    const saved = entry ? updateJournalEntry(entry.id, input) : addJournalEntry(input);
    if (!saved) {
      setErrors({ form: 'Derma could not save this entry. Check the fields and try again.' });
      return;
    }

    pushToast(entry ? 'Journal entry updated' : 'Journal entry saved', {
      tone: 'success',
      detail: entry ? trimmedTitle || undefined : 'A small note for future you.',
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={entry ? 'Edit journal entry' : 'New journal entry'}
      description="A few honest lines are enough. There is no right way to journal."
      size="md"
    >
      <form className="product-form" onSubmit={handleSubmit} noValidate>
        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="entry-date">
              Date
            </label>
            <input
              id="entry-date"
              className={`input ${errors.date ? 'has-error' : ''}`}
              type="date"
              value={date}
              max={todayKey}
              onChange={(event) => {
                setDate(event.target.value);
                clearError('date');
              }}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'entry-date-error' : undefined}
            />
            {errors.date ? (
              <p id="entry-date-error" className="field-error" role="alert">
                {errors.date}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="entry-title">
              Title <span className="field-optional">Optional</span>
            </label>
            <input
              id="entry-title"
              className="input"
              type="text"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                clearError('title');
              }}
              placeholder="e.g. A calm Sunday check-in"
              maxLength={80}
              autoComplete="off"
              aria-invalid={Boolean(errors.title)}
            />
            {errors.title ? (
              <p className="field-error" role="alert">
                {errors.title}
              </p>
            ) : null}
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="entry-note">
            Your note <span className="field-required">Required</span>
          </label>
          <div className="entry-prompts" role="group" aria-label="Writing prompts">
            <span className="entry-prompts-label">
              <Sparkles size={13} aria-hidden="true" />
              Need a start?
            </span>
            {ENTRY_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="entry-prompt-chip"
                onClick={() => addPrompt(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
          <textarea
            ref={noteRef}
            id="entry-note"
            className={`textarea textarea--tall ${errors.note ? 'has-error' : ''}`}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              clearError('note');
            }}
            placeholder="How does your skin feel today? What did your routine make room for? What would you like to remember?"
            rows={7}
            maxLength={NOTE_LIMIT}
            data-autofocus
            aria-invalid={Boolean(errors.note)}
            aria-describedby={errors.note ? 'entry-note-error' : 'entry-note-help'}
          />
          {errors.note ? (
            <p id="entry-note-error" className="field-error" role="alert">
              {errors.note}
            </p>
          ) : null}
          <p id="entry-note-help" className="field-help field-help--count">
            {note.length}/{NOTE_LIMIT}
          </p>
        </div>

        {errors.form ? (
          <p className="form-error" role="alert">
            {errors.form}
          </p>
        ) : null}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {entry ? 'Save changes' : 'Save entry'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
