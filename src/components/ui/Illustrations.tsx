import type { ReactNode } from 'react';

export function ShelfIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`shelf-illustration ${className}`.trim()}
      viewBox="0 0 280 190"
      fill="none"
      role="img"
      aria-label="A calm illustration of skincare bottles on a small shelf"
    >
      <path
        d="M58 164V74c0-15 12-27 27-27h110c15 0 27 12 27 27v90"
        fill="var(--sage-50)"
      />
      <circle cx="218" cy="50" r="22" fill="var(--accent-soft)" opacity="0.8" />
      <circle cx="64" cy="48" r="5" fill="var(--sage-200)" />
      <circle cx="236" cy="108" r="4" fill="var(--sage-200)" />
      <path
        d="M228 36c.8 3.1 2.5 4.8 5.6 5.6-3.1.8-4.8 2.5-5.6 5.6-.8-3.1-2.5-4.8-5.6-5.6 3.1-.8 4.8-2.5 5.6-5.6Z"
        fill="var(--accent)"
      />
      <rect x="38" y="156" width="204" height="8" rx="4" fill="var(--sage-200)" />
      <ellipse cx="140" cy="174" rx="86" ry="6" fill="var(--sage-100)" />

      {/* Dropper bottle */}
      <rect x="82" y="92" width="40" height="64" rx="12" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <rect x="89" y="112" width="26" height="24" rx="6" fill="var(--sage-100)" />
      <path d="M95 121h14M95 127h9" stroke="var(--sage-500)" strokeWidth="2" strokeLinecap="round" />
      <rect x="96" y="82" width="12" height="12" rx="3" fill="var(--sage-200)" />
      <rect x="93" y="72" width="18" height="12" rx="5" fill="var(--sage-600)" />

      {/* Pump bottle */}
      <rect x="132" y="100" width="48" height="56" rx="14" fill="var(--sage-500)" />
      <rect x="140" y="118" width="32" height="22" rx="6" fill="var(--ink-on-sage)" opacity="0.92" />
      <path d="M147 127h18M147 132h11" stroke="var(--sage-600)" strokeWidth="2" strokeLinecap="round" />
      <rect x="151" y="90" width="10" height="12" rx="3" fill="var(--sage-600)" />
      <path d="M151 90h18a4 4 0 0 1 4 4v3h-8v-2h-14v-5Z" fill="var(--sage-600)" />

      {/* Jar */}
      <rect x="194" y="128" width="44" height="28" rx="8" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <rect x="194" y="122" width="44" height="10" rx="5" fill="var(--sage-200)" />
      <circle cx="216" cy="144" r="4.5" fill="var(--sage-100)" />

      {/* Small sprig */}
      <path d="M68 156c0-17 3-28 11-38" stroke="var(--sage-400)" strokeWidth="2" strokeLinecap="round" />
      <path d="M72 132c-8-1-12-6-12-12 7 0 12 4 12 12Z" fill="var(--sage-200)" />
      <path d="M77 121c1-8 6-12 13-12-1 7-6 11-13 12Z" fill="var(--sage-400)" />
    </svg>
  );
}

export function RestDayIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`shelf-illustration rest-illustration ${className}`.trim()}
      viewBox="0 0 280 190"
      fill="none"
      role="img"
      aria-label="A calm crescent moon and leaves for a rest day"
    >
      <ellipse cx="140" cy="164" rx="94" ry="9" fill="var(--sage-100)" opacity="0.8" />
      <circle cx="140" cy="92" r="62" fill="var(--sage-50)" />
      <path
        d="M155 47c-24 5-41 26-41 51 0 28 22 50 50 50 11 0 21-3 29-9-8 4-17 6-26 6-27 0-48-21-48-48 0-22 14-41 36-50Z"
        fill="var(--sage-500)"
      />
      <circle cx="112" cy="66" r="3.5" fill="var(--accent)" />
      <path
        d="M76 84c.7 2.6 2.1 4 4.7 4.7-2.6.7-4 2.1-4.7 4.7-.7-2.6-2.1-4-4.7-4.7 2.6-.7 4-2.1 4.7-4.7Z"
        fill="var(--accent)"
      />
      <path
        d="M204 62c.6 2.2 1.8 3.4 4 4-2.2.6-3.4 1.8-4 4-.6-2.2-1.8-3.4-4-4 2.2-.6 3.4-1.8 4-4Z"
        fill="var(--sage-400)"
      />
      <path d="M204 146c2-19 7-32 17-42" stroke="var(--sage-400)" strokeWidth="2" strokeLinecap="round" />
      <path d="M212 130c9-1 14-6 14-14-8 0-13 5-14 14Z" fill="var(--sage-200)" />
      <path d="M208 118c-1-8-6-12-14-12 1 8 6 12 14 12Z" fill="var(--sage-400)" />
      <path d="M66 148c2-15 6-25 13-33" stroke="var(--sage-300, var(--sage-400))" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <path d="M72 136c7-1 11-5 11-11-6 0-10 4-11 11Z" fill="var(--sage-100)" />
    </svg>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  illustration?: boolean | 'rest';
  compact?: boolean;
}

export function EmptyState({
  title,
  description,
  action,
  illustration = true,
  compact = false,
}: EmptyStateProps) {
  return (
    <div className={`empty-state ${compact ? 'empty-state--compact' : ''}`.trim()}>
      {illustration === 'rest' ? (
        <RestDayIllustration />
      ) : illustration ? (
        <ShelfIllustration />
      ) : null}
      <h3 className="empty-state-title">{title}</h3>
      <p className="empty-state-description">{description}</p>
      {action ? <div className="empty-state-action">{action}</div> : null}
    </div>
  );
}
