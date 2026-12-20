interface LogoProps {
  size?: number;
  tone?: 'default' | 'light';
  wordmark?: boolean;
  className?: string;
}

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="logo-mark"
    >
      <rect width="32" height="32" rx="10" className="logo-mark-bg" />
      <path
        d="M16 5.6c1.55 5.75 4.65 8.85 10.4 10.4-5.75 1.55-8.85 4.65-10.4 10.4-1.55-5.75-4.65-8.85-10.4-10.4C11.35 14.45 14.45 11.35 16 5.6Z"
        className="logo-mark-fg"
      />
      <circle cx="16" cy="16" r="2.1" className="logo-mark-dot" />
    </svg>
  );
}

export function Logo({ size = 32, tone = 'default', wordmark = true, className = '' }: LogoProps) {
  return (
    <span className={`logo logo--${tone} ${className}`.trim()}>
      <LogoMark size={size} />
      {wordmark ? <span className="logo-word">derma</span> : null}
    </span>
  );
}
