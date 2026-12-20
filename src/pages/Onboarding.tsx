import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  Clock,
  Flame,
  Minus,
  Moon,
  MoonStar,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  SunMoon,
  Target,
} from 'lucide-react';
import { Logo } from '../components/ui/Logo';
import { getActiveRoutines, ROUTINE_SCOPE_LABELS } from '../lib/catalog';
import { formatTime12h, isValidTimeString } from '../lib/dates';
import type { GoalType, Preferences, RoutineScope, ThemeMode } from '../lib/types';
import { useDerma } from '../state/DermaContext';

const TOTAL_STEPS = 5;

const ROUTINE_OPTIONS: {
  value: RoutineScope;
  label: string;
  description: string;
  Icon: typeof Sunrise;
}[] = [
  {
    value: 'am',
    label: 'Morning',
    description: 'A fresh, simple start to the day.',
    Icon: Sunrise,
  },
  {
    value: 'pm',
    label: 'Evening',
    description: 'A calm wind-down before sleep.',
    Icon: MoonStar,
  },
  {
    value: 'both',
    label: 'Both',
    description: 'The full rhythm, morning and night.',
    Icon: SunMoon,
  },
];

export function Onboarding() {
  const { completeOnboarding } = useDerma();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [scope, setScope] = useState<RoutineScope>('both');
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [amTime, setAmTime] = useState('07:30');
  const [pmTime, setPmTime] = useState('21:30');
  const [goalType, setGoalType] = useState<GoalType>('daily');
  const [goalDays, setGoalDays] = useState(5);
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [error, setError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  const activeSlots = getActiveRoutines(scope);
  const trimmedName = name.trim();

  // Preview the chosen appearance immediately while onboarding.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0F1210' : '#F5F2EB');
  }, [theme]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const timer = window.setTimeout(() => headingRef.current?.focus({ preventScroll: true }), 30);
    return () => window.clearTimeout(timer);
  }, [step]);

  const goalLabel =
    goalType === 'daily'
      ? 'Every day'
      : `${goalDays} ${goalDays === 1 ? 'day' : 'days'} a week`;

  const buildPreferences = (): Preferences => ({
    theme,
    routineScope: scope,
    remindersEnabled,
    reminderTimes: { am: amTime || '07:30', pm: pmTime || '21:30' },
    browserNotifications: false,
    goalType,
    goalDaysPerWeek: goalType === 'daily' ? 7 : Math.min(7, Math.max(1, goalDays)),
  });

  const finish = () => {
    if (!trimmedName) {
      setStep(0);
      setError('Add a name or nickname to continue, or skip setup.');
      return;
    }
    completeOnboarding(trimmedName, buildPreferences());
    navigate('/', { replace: true });
  };

  const handleSkip = () => {
    completeOnboarding(trimmedName || 'Friend', buildPreferences());
    navigate('/', { replace: true });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (step === 0) {
      if (!trimmedName) {
        setError('Add a name or nickname to continue, or skip setup.');
        return;
      }
      setStep(1);
      return;
    }

    if (step === 2 && remindersEnabled) {
      if (activeSlots.includes('am') && !isValidTimeString(amTime)) {
        setError('Choose a valid morning reminder time.');
        return;
      }
      if (activeSlots.includes('pm') && !isValidTimeString(pmTime)) {
        setError('Choose a valid evening reminder time.');
        return;
      }
      setStep(3);
      return;
    }

    if (step === TOTAL_STEPS - 1) {
      finish();
      return;
    }

    setStep((current) => Math.min(TOTAL_STEPS - 1, current + 1));
  };

  const goBack = () => {
    setError('');
    setStep((current) => Math.max(0, current - 1));
  };

  const initial = trimmedName.charAt(0).toUpperCase() || 'D';

  return (
    <div className="onboarding">
      <aside className="onboarding-art" aria-hidden="true">
        <div className="onboarding-art-top">
          <Logo size={34} tone="light" />
          <span className="onboarding-art-tag">Your daily skin ritual</span>
        </div>

        <div className="onboarding-art-copy">
          <span className="eyebrow eyebrow--light">Consistency, made calming</span>
          <h1>
            Small rituals,
            <br />
            <span>beautifully kept.</span>
          </h1>
          <p>
            Derma turns your morning and evening routine into a quiet habit you will want to
            come back to.
          </p>
        </div>

        <div className="onboarding-visual">
          <span className="art-orb art-orb--one" />
          <span className="art-orb art-orb--two" />
          <div className="art-card">
            <div className="art-card-head">
              <span>Evening ritual</span>
              <span className="art-card-icon">
                <MoonStar size={15} />
              </span>
            </div>
            <div className="art-steps">
              <div className="art-step is-done">
                <span className="art-step-check">
                  <Check size={12} strokeWidth={3} />
                </span>
                <span>Cleanse</span>
                <span className="art-step-tag">Done</span>
              </div>
              <div className="art-step is-done">
                <span className="art-step-check">
                  <Check size={12} strokeWidth={3} />
                </span>
                <span>Serum</span>
                <span className="art-step-tag">Done</span>
              </div>
              <div className="art-step">
                <span className="art-step-check art-step-check--open" />
                <span>Moisturize</span>
                <span className="art-step-tag art-step-tag--muted">Next</span>
              </div>
            </div>
            <div className="art-progress">
              <div className="art-progress-bar">
                <span style={{ width: '67%' }} />
              </div>
              <span>2 of 3 steps</span>
            </div>
          </div>
          <div className="art-float art-float--streak">
            <Flame size={14} />
            <span>
              <strong>12</strong> day streak
            </span>
          </div>
          <div className="art-float art-float--level">
            <Sparkles size={14} />
            <span>Level 4 · Skin Scholar</span>
          </div>
        </div>

        <p className="onboarding-art-foot">
          <ShieldCheck size={15} />
          Private by design. Your ritual stays in your browser.
        </p>
      </aside>

      <section className="onboarding-panel" aria-label="Set up Derma">
        <header className="onboarding-topbar">
          <span className="onboarding-mobile-logo">
            <Logo size={30} />
          </span>
          <div className="onboarding-progress">
            <div className="onboarding-progress-copy">
              <span>
                Step {step + 1} of {TOTAL_STEPS}
              </span>
              <span className="onboarding-progress-label">
                {step === 0 && 'Your name'}
                {step === 1 && 'Routine focus'}
                {step === 2 && 'Reminders'}
                {step === 3 && 'Your rhythm'}
                {step === 4 && 'Your look'}
              </span>
            </div>
            <div
              className="onboarding-segments"
              role="progressbar"
              aria-label="Onboarding progress"
              aria-valuemin={1}
              aria-valuemax={TOTAL_STEPS}
              aria-valuenow={step + 1}
            >
              {Array.from({ length: TOTAL_STEPS }, (_, index) => (
                <span
                  key={index}
                  className={`onboarding-segment ${index < step ? 'is-done' : ''} ${
                    index === step ? 'is-active' : ''
                  }`}
                />
              ))}
            </div>
          </div>
          {step < TOTAL_STEPS - 1 ? (
            <button type="button" className="onboarding-skip" onClick={handleSkip}>
              Skip setup
            </button>
          ) : (
            <span className="onboarding-skip-spacer" aria-hidden="true" />
          )}
        </header>

        <form className="onboarding-form" onSubmit={handleSubmit} noValidate>
          <div className="onboarding-step" key={step}>
            {step === 0 ? (
              <>
                <span className="eyebrow">Welcome to Derma</span>
                <h2 className="onboarding-step-title" ref={headingRef} tabIndex={-1}>
                  What should we call you?
                </h2>
                <p className="onboarding-step-text">
                  A first name or nickname for your greeting. It stays private on this device.
                </p>
                <div className="field onboarding-name-field">
                  <label className="field-label" htmlFor="onboarding-name">
                    Your name or nickname
                  </label>
                  <input
                    id="onboarding-name"
                    className={`input input--lg ${error ? 'has-error' : ''}`}
                    type="text"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      if (error) setError('');
                    }}
                    placeholder="e.g. Maya"
                    autoComplete="given-name"
                    maxLength={30}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'onboarding-error' : 'onboarding-name-help'}
                  />
                  <p id="onboarding-name-help" className="field-help">
                    You can change this later in Settings.
                  </p>
                </div>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <span className="eyebrow">Routine focus</span>
                <h2 className="onboarding-step-text-title onboarding-step-title" ref={headingRef} tabIndex={-1}>
                  Which rituals are you tracking?
                </h2>
                <p className="onboarding-step-text">
                  Pick what fits your life right now. You can switch this anytime in Settings.
                </p>
                <div className="choice-stack" role="group" aria-label="Routine focus">
                  {ROUTINE_OPTIONS.map((option) => {
                    const Icon = option.Icon;
                    const selected = scope === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={`choice-card ${selected ? 'is-selected' : ''}`}
                        aria-pressed={selected}
                        onClick={() => setScope(option.value)}
                      >
                        <span className={`choice-icon ${option.value === 'pm' ? 'choice-icon--evening' : ''}`}>
                          <Icon size={21} strokeWidth={1.9} aria-hidden="true" />
                        </span>
                        <span className="choice-copy">
                          <span className="choice-title">{option.label}</span>
                          <span className="choice-description">{option.description}</span>
                        </span>
                        <span className="choice-radio" aria-hidden="true">
                          {selected ? <Check size={14} strokeWidth={2.8} /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="onboarding-tip">
                  Tracking both? Your daily quests will include a full-day bonus.
                </p>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <span className="eyebrow">Gentle reminders</span>
                <h2 className="onboarding-step-title" ref={headingRef} tabIndex={-1}>
                  When should we nudge you?
                </h2>
                <p className="onboarding-step-text">
                  Choose times that fit your day. Reminders appear in Derma, and you can turn
                  them off at any time.
                </p>

                <div className="reminder-toggle-card">
                  <span className="reminder-toggle-copy">
                    <span className="reminder-toggle-icon">
                      <Bell size={18} aria-hidden="true" />
                    </span>
                    <span>
                      <span className="choice-title">Remind me</span>
                      <span className="choice-description">
                        A gentle prompt for your tracked rituals.
                      </span>
                    </span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={remindersEnabled}
                    aria-label="Remind me"
                    className={`switch ${remindersEnabled ? 'is-on' : ''}`}
                    onClick={() => setRemindersEnabled((current) => !current)}
                  >
                    <span className="switch-knob" />
                  </button>
                </div>

                {remindersEnabled ? (
                  <div className="reminder-times">
                    {activeSlots.includes('am') ? (
                      <label className="time-card">
                        <span className="time-card-icon time-card-icon--morning">
                          <Sunrise size={20} aria-hidden="true" />
                        </span>
                        <span className="time-card-copy">
                          <span className="choice-title">Morning reminder</span>
                          <span className="choice-description">
                            {isValidTimeString(amTime)
                              ? `A soft start at ${formatTime12h(amTime)}`
                              : 'Choose a time'}
                          </span>
                        </span>
                        <span className="time-input-wrap">
                          <Clock size={15} aria-hidden="true" />
                          <input
                            className="time-input"
                            type="time"
                            value={amTime}
                            onChange={(event) => {
                              setAmTime(event.target.value);
                              if (error) setError('');
                            }}
                            aria-label="Morning reminder time"
                          />
                        </span>
                      </label>
                    ) : null}
                    {activeSlots.includes('pm') ? (
                      <label className="time-card">
                        <span className="time-card-icon time-card-icon--evening">
                          <MoonStar size={20} aria-hidden="true" />
                        </span>
                        <span className="time-card-copy">
                          <span className="choice-title">Evening reminder</span>
                          <span className="choice-description">
                            {isValidTimeString(pmTime)
                              ? `A calm cue at ${formatTime12h(pmTime)}`
                              : 'Choose a time'}
                          </span>
                        </span>
                        <span className="time-input-wrap">
                          <Clock size={15} aria-hidden="true" />
                          <input
                            className="time-input"
                            type="time"
                            value={pmTime}
                            onChange={(event) => {
                              setPmTime(event.target.value);
                              if (error) setError('');
                            }}
                            aria-label="Evening reminder time"
                          />
                        </span>
                      </label>
                    ) : null}
                  </div>
                ) : (
                  <div className="reminder-off-note">
                    No reminders for now. You can still open Derma whenever it suits you.
                  </div>
                )}
              </>
            ) : null}

            {step === 3 ? (
              <>
                <span className="eyebrow">Your rhythm</span>
                <h2 className="onboarding-step-title" ref={headingRef} tabIndex={-1}>
                  Set a goal that feels kind.
                </h2>
                <p className="onboarding-step-text">
                  Consistency looks different for everyone. Choose a daily or weekly goal, and
                  know that streak freezes are there to cover a missed day.
                </p>

                <div className="goal-options" role="group" aria-label="Consistency goal type">
                  <button
                    type="button"
                    className={`goal-card ${goalType === 'daily' ? 'is-selected' : ''}`}
                    aria-pressed={goalType === 'daily'}
                    onClick={() => setGoalType('daily')}
                  >
                    <span className="choice-icon">
                      <CalendarDays size={21} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="choice-copy">
                      <span className="choice-title">Daily rhythm</span>
                      <span className="choice-description">
                        Complete a routine every day. A steady, simple cadence.
                      </span>
                    </span>
                    <span className="choice-radio" aria-hidden="true">
                      {goalType === 'daily' ? <Check size={14} strokeWidth={2.8} /> : null}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`goal-card ${goalType === 'weekly' ? 'is-selected' : ''}`}
                    aria-pressed={goalType === 'weekly'}
                    onClick={() => setGoalType('weekly')}
                  >
                    <span className="choice-icon">
                      <Target size={21} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="choice-copy">
                      <span className="choice-title">Weekly rhythm</span>
                      <span className="choice-description">
                        Choose how many days a week you want to show up.
                      </span>
                    </span>
                    <span className="choice-radio" aria-hidden="true">
                      {goalType === 'weekly' ? <Check size={14} strokeWidth={2.8} /> : null}
                    </span>
                  </button>
                </div>

                {goalType === 'weekly' ? (
                  <div className="goal-stepper-card">
                    <div className="goal-stepper-top">
                      <div>
                        <span className="choice-title">Days per week</span>
                        <span className="choice-description">Pick between 1 and 7 days.</span>
                      </div>
                      <div className="stepper" role="group" aria-label="Days per week">
                        <button
                          type="button"
                          className="stepper-btn"
                          aria-label="Decrease days per week"
                          disabled={goalDays <= 1}
                          onClick={() => setGoalDays((current) => Math.max(1, current - 1))}
                        >
                          <Minus size={16} aria-hidden="true" />
                        </button>
                        <span className="stepper-value" aria-live="polite">
                          {goalDays}
                        </span>
                        <button
                          type="button"
                          className="stepper-btn"
                          aria-label="Increase days per week"
                          disabled={goalDays >= 7}
                          onClick={() => setGoalDays((current) => Math.min(7, current + 1))}
                        >
                          <Plus size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <div className="goal-dots" aria-hidden="true">
                      {Array.from({ length: 7 }, (_, index) => (
                        <span key={index} className={index < goalDays ? 'is-on' : ''} />
                      ))}
                    </div>
                    <p className="goal-summary-line">
                      Your goal: <strong>{goalLabel}</strong>
                    </p>
                  </div>
                ) : (
                  <div className="goal-daily-note">
                    <span className="goal-daily-icon">
                      <Sparkles size={18} aria-hidden="true" />
                    </span>
                    <p>
                      Your goal: <strong>Every day</strong>. A missed scheduled day uses a streak
                      freeze automatically, so a small slip never wipes out your progress.
                    </p>
                  </div>
                )}
              </>
            ) : null}

            {step === 4 ? (
              <>
                <span className="eyebrow">Almost there</span>
                <h2 className="onboarding-step-title" ref={headingRef} tabIndex={-1}>
                  Choose your look.
                </h2>
                <p className="onboarding-step-text">
                  Light and dark are both made with care. Switch whenever you like from the
                  header or Settings.
                </p>

                <div className="theme-options" role="group" aria-label="Appearance">
                  {(['light', 'dark'] as ThemeMode[]).map((mode) => {
                    const selected = theme === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        className={`theme-option ${selected ? 'is-selected' : ''}`}
                        aria-pressed={selected}
                        onClick={() => setTheme(mode)}
                      >
                        <span className={`theme-preview theme-preview--${mode}`} aria-hidden="true">
                          <span className="theme-preview-side">
                            <span className="tp-logo" />
                            <span className="tp-nav" />
                            <span className="tp-nav tp-nav--short" />
                            <span className="tp-nav" />
                          </span>
                          <span className="theme-preview-main">
                            <span className="tp-row">
                              <span className="tp-line tp-line--title" />
                              <span className="tp-avatar" />
                            </span>
                            <span className="tp-card">
                              <span className="tp-ring" />
                              <span className="tp-card-copy">
                                <span className="tp-line" />
                                <span className="tp-line tp-line--muted" />
                              </span>
                            </span>
                            <span className="tp-bars">
                              <span />
                              <span />
                              <span />
                              <span />
                              <span />
                            </span>
                          </span>
                        </span>
                        <span className="theme-option-label">
                          <span className="theme-option-name">
                            {mode === 'light' ? (
                              <Sun size={17} aria-hidden="true" />
                            ) : (
                              <Moon size={17} aria-hidden="true" />
                            )}
                            {mode === 'light' ? 'Light' : 'Dark'}
                          </span>
                          <span className="theme-option-radio" aria-hidden="true">
                            {selected ? <Check size={13} strokeWidth={3} /> : null}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="onboarding-summary">
                  <span className="onboarding-summary-avatar" aria-hidden="true">
                    {initial}
                  </span>
                  <div className="onboarding-summary-copy">
                    <span className="onboarding-summary-title">
                      You&apos;re all set, {trimmedName || 'friend'}.
                    </span>
                    <span className="onboarding-summary-sub">
                      We added an example routine to your shelf. Edit it or replace it with
                      your own products anytime.
                    </span>
                  </div>
                  <div className="onboarding-summary-chips">
                    <span>{ROUTINE_SCOPE_LABELS[scope]}</span>
                    <span>{goalLabel}</span>
                    <span>
                      {remindersEnabled
                        ? activeSlots
                            .map((slot) =>
                              formatTime12h(slot === 'am' ? amTime : pmTime),
                            )
                            .join(' · ')
                        : 'No reminders'}
                    </span>
                  </div>
                </div>
              </>
            ) : null}

            {error ? (
              <p id="onboarding-error" className="form-error" role="alert">
                {error}
              </p>
            ) : null}
          </div>

          <div className={`onboarding-nav ${step === 0 ? 'onboarding-nav--first' : ''}`}>
            {step > 0 ? (
              <button type="button" className="btn btn-ghost" onClick={goBack}>
                <ArrowLeft size={17} aria-hidden="true" />
                Back
              </button>
            ) : (
              <span className="onboarding-nav-spacer" aria-hidden="true" />
            )}
            <button type="submit" className="btn btn-primary btn-lg onboarding-next">
              {step === TOTAL_STEPS - 1 ? (
                <>
                  Start my ritual
                  <Sparkles size={17} aria-hidden="true" />
                </>
              ) : (
                <>
                  Continue
                  <ArrowRight size={17} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
