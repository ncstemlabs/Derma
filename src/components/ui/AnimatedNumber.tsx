import { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  format?: (value: number) => string;
  className?: string;
  durationMs?: number;
  /** Optional starting value for a count-up when the component mounts. */
  startFrom?: number;
}

/**
 * Counts smoothly to a new value. The final value is always available to
 * assistive technology, and reduced-motion users see the value immediately.
 */
export function AnimatedNumber({
  value,
  format = (current) => Math.round(current).toLocaleString('en-US'),
  className = '',
  durationMs = 650,
  startFrom,
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(startFrom ?? value);
  const previousRef = useRef(startFrom ?? value);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    const from = previousRef.current;
    const to = value;
    previousRef.current = to;
    if (from === to) return undefined;
    if (reduceMotion) {
      setDisplay(to);
      return undefined;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (to - from) * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setDisplay(to);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // startFrom is intentionally read only on mount via previousRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, durationMs, reduceMotion]);

  return (
    <>
      <span className={className} aria-hidden="true">
        {format(display)}
      </span>
      <span className="visually-hidden">{format(value)}</span>
    </>
  );
}
