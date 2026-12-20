import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Flame, Sparkles } from 'lucide-react';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { STREAK_MILESTONES } from '../../lib/gamification';
import { useDerma, type Celebration } from '../../state/DermaContext';

const PETALS = [
  { x: 8, delay: 0, duration: 3.4, rotate: 18, tone: 'sage', size: 12 },
  { x: 18, delay: 0.4, duration: 4.1, rotate: 72, tone: 'accent', size: 9 },
  { x: 29, delay: 0.15, duration: 3.8, rotate: 35, tone: 'gold', size: 14 },
  { x: 39, delay: 0.7, duration: 4.4, rotate: 110, tone: 'sage', size: 10 },
  { x: 48, delay: 0.25, duration: 3.6, rotate: 50, tone: 'cream', size: 13 },
  { x: 57, delay: 0.55, duration: 4.2, rotate: 140, tone: 'accent', size: 11 },
  { x: 67, delay: 0.05, duration: 3.9, rotate: 22, tone: 'sage', size: 14 },
  { x: 76, delay: 0.65, duration: 4.5, rotate: 95, tone: 'gold', size: 9 },
  { x: 86, delay: 0.3, duration: 3.7, rotate: 60, tone: 'cream', size: 12 },
  { x: 93, delay: 0.8, duration: 4.3, rotate: 155, tone: 'accent', size: 10 },
  { x: 13, delay: 0.9, duration: 4.6, rotate: 130, tone: 'gold', size: 8 },
  { x: 63, delay: 0.95, duration: 4.0, rotate: 15, tone: 'sage', size: 9 },
];

const MILESTONE_COPY: Record<number, string> = {
  3: 'Three days in. The habit is taking root.',
  7: 'A full week of showing up for yourself.',
  14: 'Two weeks of steady, thoughtful care.',
  30: 'A month of quiet consistency. That is something to be proud of.',
  60: 'Sixty days of showing up. Your ritual is part of your rhythm now.',
  100: 'One hundred days. That is a remarkable kind of consistency.',
};

function CelebrationOverlay({
  celebration,
  onDismiss,
}: {
  celebration: Celebration;
  onDismiss: () => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { stats } = useDerma();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => buttonRef.current?.focus(), 80);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onDismiss();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      previousFocused?.focus?.({ preventScroll: true });
    };
  }, [onDismiss]);

  let eyebrow = '';
  let title = '';
  let body = '';
  let xpLine: string | null = null;
  let buttonLabel = 'Continue';
  let medallion: ReactNode = null;
  let tone = 'routine';

  const currentStreak = stats.currentStreak;
  const nextStreakMilestone =
    STREAK_MILESTONES.find((milestone) => currentStreak < milestone) ?? null;
  const previousStreakMilestone =
    [...STREAK_MILESTONES].reverse().find((milestone) => currentStreak >= milestone) ?? 0;
  const streakProgress = nextStreakMilestone
    ? Math.min(
        100,
        Math.round(
          ((currentStreak - previousStreakMilestone) /
            (nextStreakMilestone - previousStreakMilestone)) *
            100,
        ),
      )
    : 100;

  if (celebration.type === 'routine') {
    tone = celebration.slot === 'am' ? 'morning' : 'evening';
    eyebrow = celebration.slot === 'am' ? 'Morning ritual complete' : 'Evening ritual complete';
    title = celebration.slot === 'am' ? 'A lovely start to your day.' : 'Beautifully wound down.';
    body = `${celebration.completedSteps} of ${celebration.totalSteps} steps checked off. Come back tomorrow to keep the rhythm going.`;
    if (celebration.xpGained > 0) {
      xpLine = `+${celebration.xpGained} XP`;
    } else {
      xpLine = 'Routine complete';
    }
    buttonLabel = 'Continue';
    medallion = (
      <div className={`celebration-medallion celebration-medallion--${tone}`}>
        <span className="celebration-pulse celebration-pulse--one" aria-hidden="true" />
        <span className="celebration-pulse celebration-pulse--two" aria-hidden="true" />
        <span className="celebration-medallion-core">
          <Check size={46} strokeWidth={2.4} aria-hidden="true" className="celebration-check" />
        </span>
      </div>
    );
  } else if (celebration.type === 'level') {
    tone = 'level';
    eyebrow = 'Level up';
    title = `Level ${celebration.level} · ${celebration.levelName}`;
    body = celebration.blurb;
    xpLine = 'A new chapter in your ritual';
    buttonLabel = 'Lovely';
    medallion = (
      <div className="celebration-medallion celebration-medallion--level">
        <span className="celebration-pulse celebration-pulse--one" aria-hidden="true" />
        <span className="celebration-pulse celebration-pulse--two" aria-hidden="true" />
        <span className="celebration-medallion-core">
          <Sparkles size={28} strokeWidth={1.8} aria-hidden="true" className="celebration-sparkle" />
          <span className="celebration-level-number">{celebration.level}</span>
        </span>
      </div>
    );
  } else {
    tone = 'streak';
    eyebrow = 'Streak milestone';
    title = `${celebration.days} days strong.`;
    body = MILESTONE_COPY[celebration.days] ?? 'Your consistency is something to celebrate.';
    xpLine = `${celebration.days}-day milestone`;
    buttonLabel = 'Keep going';
    medallion = (
      <div className="celebration-medallion celebration-medallion--streak">
        <span className="celebration-pulse celebration-pulse--one" aria-hidden="true" />
        <span className="celebration-pulse celebration-pulse--two" aria-hidden="true" />
        <span className="celebration-medallion-core">
          <Flame size={34} strokeWidth={1.9} aria-hidden="true" />
          <span className="celebration-streak-number">{celebration.days}</span>
        </span>
      </div>
    );
  }

  return (
    <div
      className="celebration-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <div
        className={`celebration-petals celebration-petals--${celebration.type}`}
        aria-hidden="true"
      >
        {PETALS.map((petal, index) => (
          <span
            key={index}
            className={`celebration-petal celebration-petal--${petal.tone}`}
            style={{
              left: `${petal.x}%`,
              width: petal.size,
              height: petal.size * 0.62,
              animationDelay: `${petal.delay}s`,
              animationDuration: `${petal.duration}s`,
              transform: `rotate(${petal.rotate}deg)`,
            }}
          />
        ))}
      </div>
      <div
        className={`celebration-card celebration-card--${tone}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebration-title"
        aria-describedby="celebration-body"
      >
        {medallion}
        <span className="eyebrow celebration-eyebrow">{eyebrow}</span>
        <h2 id="celebration-title" className="celebration-title">
          {title}
        </h2>
        <p id="celebration-body" className="celebration-body">
          {body}
        </p>
        {xpLine ? (
          <div className="celebration-xp">
            {celebration.type === 'routine' && celebration.xpGained > 0 ? (
              <span className="celebration-xp-text">
                +<AnimatedNumber value={celebration.xpGained} startFrom={0} durationMs={850} /> XP
              </span>
            ) : (
              xpLine
            )}
          </div>
        ) : null}
        {celebration.type === 'routine' ? (
          <div className="celebration-streak">
            <div className="celebration-streak-head">
              <span className="celebration-streak-pill">
                <Flame size={14} aria-hidden="true" />
                <strong>{currentStreak}</strong>-day streak
              </span>
              <span className="celebration-streak-next">
                {nextStreakMilestone
                  ? `${nextStreakMilestone - currentStreak} ${nextStreakMilestone - currentStreak === 1 ? 'day' : 'days'} to ${nextStreakMilestone}`
                  : 'All milestones earned'}
              </span>
            </div>
            <div
              className="progress-bar progress-bar--thin celebration-streak-bar"
              role="progressbar"
              aria-label="Progress to next streak milestone"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={streakProgress}
            >
              <span
                className="progress-bar-fill progress-bar-fill--gold"
                style={{ width: `${streakProgress}%` }}
              />
            </div>
          </div>
        ) : null}
        {celebration.type === 'level' ? (
          <div className="celebration-level-progress">
            <div
              className="progress-bar progress-bar--thin"
              role="progressbar"
              aria-label="Progress to next level"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={stats.level.progressPercent}
            >
              <span
                className="progress-bar-fill progress-bar-fill--gold"
                style={{ width: `${stats.level.progressPercent}%` }}
              />
            </div>
            <span>
              {stats.level.nextLevel
                ? `${stats.level.xpToNext.toLocaleString('en-US')} XP to Level ${stats.level.nextLevel.level} · ${stats.level.nextLevel.name}`
                : 'You’ve reached the highest level.'}
            </span>
          </div>
        ) : null}
        {celebration.type === 'streak' ? (
          <div className="celebration-milestones" aria-label="Streak milestones">
            {STREAK_MILESTONES.map((milestone) => (
              <span
                key={milestone}
                className={`celebration-milestone ${
                  celebration.days >= milestone ? 'is-earned' : ''
                } ${celebration.days === milestone ? 'is-current' : ''}`}
              >
                {milestone}
              </span>
            ))}
          </div>
        ) : null}
        <button
          ref={buttonRef}
          type="button"
          className="btn btn-primary btn-lg celebration-button"
          onClick={onDismiss}
        >
          {buttonLabel}
        </button>
      </div>
    </div>
  );
}

export function CelebrationHost() {
  const { celebrations, dismissCelebration } = useDerma();
  const current = celebrations[0];
  if (!current) return null;
  return createPortal(
    <CelebrationOverlay key={current.id} celebration={current} onDismiss={dismissCelebration} />,
    document.body,
  );
}
