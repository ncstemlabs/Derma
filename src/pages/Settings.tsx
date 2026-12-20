import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Check,
  Clock,
  Download,
  Lock,
  Minus,
  Moon,
  Palette,
  Plus,
  ShieldCheck,
  Sun,
  SunMoon,
  Target,
  Trash2,
  UserRound,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { RoutineSlotIcon } from '../components/ui/IconBadges';
import { PageHeader } from '../components/ui/PageHeader';
import { useToast } from '../components/ui/Toast';
import { getActiveRoutines } from '../lib/catalog';
import {
  formatMonthDayYear,
  formatTime12h,
  isValidTimeString,
  toDateKey,
} from '../lib/dates';
import { getGoalDays, getGoalLabel } from '../lib/gamification';
import type { RoutineScope, ThemeMode } from '../lib/types';
import { useDerma } from '../state/DermaContext';
import { STREAK_MILESTONES } from '../lib/gamification';

const SCOPE_OPTIONS: {
  value: RoutineScope;
  label: string;
  description: string;
  Icon: typeof Sun;
}[] = [
  {
    value: 'both',
    label: 'Both routines',
    description: 'Track morning and evening. Set days for each product.',
    Icon: SunMoon,
  },
  {
    value: 'am',
    label: 'Morning only',
    description: 'Track your morning ritual. Evening products stay saved.',
    Icon: Sun,
  },
  {
    value: 'pm',
    label: 'Evening only',
    description: 'Track your evening ritual. Morning products stay saved.',
    Icon: Moon,
  },
];

export function Settings() {
  const {
    state,
    stats,
    todayKey,
    updateProfile,
    setTheme,
    updatePreferences,
    setBrowserNotifications,
    clearAllData,
  } = useDerma();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const prefs = state.preferences;
  const activeRoutines = getActiveRoutines(prefs.routineScope);
  const goalDays = getGoalDays(prefs);
  const initial = state.profile.name.trim().charAt(0).toUpperCase() || 'D';

  const [nameDraft, setNameDraft] = useState(state.profile.name);
  const [nameError, setNameError] = useState('');
  const [timeDrafts, setTimeDrafts] = useState(prefs.reminderTimes);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    setNameDraft(state.profile.name);
  }, [state.profile.name]);

  useEffect(() => {
    setTimeDrafts({
      am: prefs.reminderTimes.am,
      pm: prefs.reminderTimes.pm,
    });
  }, [prefs.reminderTimes.am, prefs.reminderTimes.pm]);

  const profileDirty = nameDraft.trim() !== state.profile.name;

  const handleSaveProfile = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameError('Add a name or nickname to save.');
      return;
    }
    setNameError('');
    updateProfile(trimmed);
    pushToast('Profile updated', { tone: 'success', detail: `Derma will greet you as ${trimmed}.` });
  };

  const handleScopeChange = (scope: RoutineScope) => {
    if (scope !== prefs.routineScope) updatePreferences({ routineScope: scope });
  };

  const handleGoalTypeChange = (type: 'daily' | 'weekly') => {
    if (type === prefs.goalType) return;
    if (type === 'daily') {
      updatePreferences({ goalType: 'daily', goalDaysPerWeek: 7 });
    } else {
      const weeklyDays = prefs.goalDaysPerWeek >= 7 ? 5 : Math.min(7, Math.max(1, prefs.goalDaysPerWeek));
      updatePreferences({ goalType: 'weekly', goalDaysPerWeek: weeklyDays });
    }
  };

  const handleGoalDaysChange = (next: number) => {
    const clamped = Math.min(7, Math.max(1, next));
    if (clamped !== prefs.goalDaysPerWeek) {
      updatePreferences({ goalType: 'weekly', goalDaysPerWeek: clamped });
    }
  };

  const handleTimeChange = (slot: 'am' | 'pm', value: string) => {
    setTimeDrafts((previous) => ({ ...previous, [slot]: value }));
    if (isValidTimeString(value) && value !== prefs.reminderTimes[slot]) {
      updatePreferences({ reminderTimes: { [slot]: value } });
    }
  };

  const handleTimeBlur = (slot: 'am' | 'pm') => {
    if (!isValidTimeString(timeDrafts[slot])) {
      setTimeDrafts((previous) => ({ ...previous, [slot]: prefs.reminderTimes[slot] }));
    }
  };

  const notificationsSupported = typeof Notification !== 'undefined';
  const notificationPermission: NotificationPermission | 'unsupported' = notificationsSupported
    ? Notification.permission
    : 'unsupported';

  const handleToggleNotifications = async () => {
    if (!notificationsSupported) return;
    const next = !prefs.browserNotifications;
    const ok = await setBrowserNotifications(next);
    if (ok) {
      pushToast(next ? 'Browser notifications turned on' : 'Browser notifications turned off', {
        tone: 'info',
        detail: next ? 'Alerts arrive at reminder times while Derma is open in a tab.' : undefined,
      });
    }
  };

  const handleExport = () => {
    try {
      const payload = {
        app: 'Derma',
        version: 1,
        exportedAt: new Date().toISOString(),
        profile: state.profile,
        preferences: state.preferences,
        customCategories: state.customCategories,
        products: state.products,
        routineOrder: state.routineOrder,
        days: state.days,
        dayRequirements: state.dayRequirements,
        xpEvents: state.xpEvents,
        journalEntries: state.journal,
        achievements: state.achievements,
        examplesDismissed: state.examplesDismissed,
        note: 'Progress photos are stored separately in this browser (IndexedDB) and are not included in this export.',
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const filename = `derma-backup-${todayKey}.json`;
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      pushToast('Export downloaded', { tone: 'success', detail: filename });
    } catch {
      pushToast('Derma could not create the export file. Try again.', { tone: 'error' });
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      await clearAllData();
      pushToast('All Derma data cleared from this browser', { tone: 'info' });
      navigate('/', { replace: true });
    } catch {
      setClearing(false);
      pushToast('Derma could not clear all data. Try again.', { tone: 'error' });
    }
  };

  let joinedLabel = '';
  try {
    joinedLabel = formatMonthDayYear(toDateKey(new Date(state.profile.joinedAt)));
  } catch {
    joinedLabel = '';
  }

  return (
    <div className="settings-page">
      <PageHeader
        eyebrow="Settings"
        title="Make Derma feel like yours."
        subtitle="Your profile, reminders, routines, and data — all private and stored in this browser."
      />

      <div className="settings-grid">
        <section className="card settings-card" aria-labelledby="settings-profile-title">
          <div className="settings-card-head">
            <span className="settings-icon" aria-hidden="true">
              <UserRound size={19} />
            </span>
            <div>
              <h2 id="settings-profile-title" className="section-title">
                Profile
              </h2>
              <p>How Derma greets you and celebrates your progress.</p>
            </div>
          </div>

          <form className="settings-profile" onSubmit={handleSaveProfile} noValidate>
            <span className="avatar avatar--xl" aria-hidden="true">
              {initial}
            </span>
            <div className="field settings-profile-field">
              <label className="field-label" htmlFor="settings-name">
                Name or nickname
              </label>
              <div className="settings-name-row">
                <input
                  id="settings-name"
                  className={`input ${nameError ? 'has-error' : ''}`}
                  type="text"
                  value={nameDraft}
                  onChange={(event) => {
                    setNameDraft(event.target.value);
                    if (nameError) setNameError('');
                  }}
                  maxLength={30}
                  autoComplete="given-name"
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? 'settings-name-error' : 'settings-name-help'}
                />
                <button type="submit" className="btn btn-primary" disabled={!profileDirty}>
                  Save
                </button>
              </div>
              {nameError ? (
                <p id="settings-name-error" className="field-error" role="alert">
                  {nameError}
                </p>
              ) : (
                <p id="settings-name-help" className="field-help">
                  Used on your dashboard greeting and profile card.
                </p>
              )}
            </div>
          </form>

          <div className="settings-profile-meta">
            <span className="pill pill--soft">
              Level {stats.level.level} · {stats.level.name}
            </span>
            {joinedLabel ? <span>With Derma since {joinedLabel}</span> : null}
          </div>
        </section>

        <section className="card settings-card" aria-labelledby="settings-appearance-title">
          <div className="settings-card-head">
            <span className="settings-icon" aria-hidden="true">
              <Palette size={19} />
            </span>
            <div>
              <h2 id="settings-appearance-title" className="section-title">
                Appearance
              </h2>
              <p>Light and dark are both made with care. Pick what feels right today.</p>
            </div>
          </div>

          <div className="appearance-options" role="group" aria-label="Appearance">
            {(['light', 'dark'] as ThemeMode[]).map((mode) => {
              const selected = prefs.theme === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  className={`appearance-option ${selected ? 'is-selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => setTheme(mode)}
                >
                  <span className={`appearance-swatch appearance-swatch--${mode}`} aria-hidden="true">
                    <span className="swatch-side">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="swatch-main">
                      <i className="swatch-title" />
                      <i className="swatch-card" />
                      <i className="swatch-card swatch-card--short" />
                    </span>
                  </span>
                  <span className="appearance-label">
                    <span className="appearance-name">
                      {mode === 'light' ? (
                        <Sun size={16} aria-hidden="true" />
                      ) : (
                        <Moon size={16} aria-hidden="true" />
                      )}
                      {mode === 'light' ? 'Light' : 'Dark'}
                    </span>
                    <span className="appearance-radio" aria-hidden="true">
                      {selected ? <Check size={13} strokeWidth={3} /> : null}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="field-help">Appearance changes immediately and is remembered on this device.</p>
        </section>

        <section className="card settings-card" aria-labelledby="settings-routine-title">
          <div className="settings-card-head">
            <span className="settings-icon" aria-hidden="true">
              <Target size={19} />
            </span>
            <div>
              <h2 id="settings-routine-title" className="section-title">
                Routine &amp; goal
              </h2>
              <p>Choose what you track and set a rhythm that feels kind. Each product can have its own days.</p>
            </div>
          </div>

          <div className="settings-subsection">
            <span className="field-label">Routine focus</span>
            <div className="settings-choice-list" role="group" aria-label="Routine focus">
              {SCOPE_OPTIONS.map((option) => {
                const Icon = option.Icon;
                const selected = prefs.routineScope === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`settings-choice ${selected ? 'is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => handleScopeChange(option.value)}
                  >
                    <span
                      className={`settings-choice-icon ${
                        option.value === 'pm' ? 'settings-choice-icon--evening' : ''
                      }`}
                    >
                      <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="settings-choice-copy">
                      <span className="settings-choice-title">{option.label}</span>
                      <span className="settings-choice-desc">{option.description}</span>
                    </span>
                    <span className="choice-radio" aria-hidden="true">
                      {selected ? <Check size={13} strokeWidth={2.8} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="field-help">
              Paused routines keep their products and history. Turn one back on whenever you like.
            </p>
          </div>

          <div className="settings-divider" />

          <div className="settings-subsection">
            <div className="settings-subhead">
              <span className="field-label">Consistency goal</span>
              <span className="pill pill--soft">{getGoalLabel(prefs)}</span>
            </div>
            <div className="segmented segmented--full" role="group" aria-label="Goal type">
              <button
                type="button"
                className={`segmented-item ${prefs.goalType === 'daily' ? 'is-active' : ''}`}
                aria-pressed={prefs.goalType === 'daily'}
                onClick={() => handleGoalTypeChange('daily')}
              >
                Daily rhythm
              </button>
              <button
                type="button"
                className={`segmented-item ${prefs.goalType === 'weekly' ? 'is-active' : ''}`}
                aria-pressed={prefs.goalType === 'weekly'}
                onClick={() => handleGoalTypeChange('weekly')}
              >
                Weekly rhythm
              </button>
            </div>

            {prefs.goalType === 'weekly' ? (
              <div className="goal-stepper-inline">
                <div className="goal-stepper-inline-copy">
                  <strong>{goalDays} days a week</strong>
                  <span>Streak freezes cover missed scheduled days.</span>
                </div>
                <div className="stepper" role="group" aria-label="Days per week">
                  <button
                    type="button"
                    className="stepper-btn"
                    aria-label="Decrease days per week"
                    disabled={goalDays <= 1}
                    onClick={() => handleGoalDaysChange(goalDays - 1)}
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
                    onClick={() => handleGoalDaysChange(goalDays + 1)}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <p className="field-help">
                Aim to complete at least one routine every day. Streak freezes cover missed scheduled days automatically.
              </p>
            )}
            <p className="field-help">
              Your weekly consistency is the number of days with at least one completed routine.
              Rest days with no scheduled steps are not counted. Changes save automatically.
            </p>
          </div>

          <div className="settings-quick-links">
            <Link to="/routine" className="btn btn-secondary btn-sm">
              Open today’s ritual
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/products" className="btn btn-secondary btn-sm">
              Manage products, days &amp; order
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="card settings-card" aria-labelledby="settings-reminders-title">
          <div className="settings-card-head">
            <span className="settings-icon" aria-hidden="true">
              <Bell size={19} />
            </span>
            <div>
              <h2 id="settings-reminders-title" className="section-title">
                Reminders
              </h2>
              <p>Gentle cues for the routines you track, at times that suit your day.</p>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row-copy">
              <span className="setting-row-title">Gentle reminders</span>
              <span className="setting-row-desc">
                Show a soft nudge in Derma after a reminder time passes until that ritual is
                complete.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.remindersEnabled}
              aria-label="Gentle reminders"
              className={`switch ${prefs.remindersEnabled ? 'is-on' : ''}`}
              onClick={() => updatePreferences({ remindersEnabled: !prefs.remindersEnabled })}
            >
              <span className="switch-knob" />
            </button>
          </div>

          <div className={`reminder-settings-list ${prefs.remindersEnabled ? '' : 'is-disabled'}`}>
            {activeRoutines.map((slot) => {
              const draft = timeDrafts[slot];
              const valid = isValidTimeString(draft);
              const label = slot === 'am' ? 'Morning reminder' : 'Evening reminder';
              const inputId = `settings-reminder-${slot}`;
              return (
                <div className="reminder-setting-row" key={slot}>
                  <span className={`reminder-row-icon reminder-row-icon--${slot}`} aria-hidden="true">
                    <RoutineSlotIcon slot={slot} size={18} />
                  </span>
                  <div className="reminder-setting-copy">
                    <label htmlFor={inputId} className="setting-row-title">
                      {label}
                    </label>
                    <span className="setting-row-desc">
                      {valid ? `Nudge at ${formatTime12h(draft)}` : 'Enter a valid time'}
                    </span>
                  </div>
                  <div className={`time-input-wrap ${valid ? '' : 'has-error'}`}>
                    <Clock size={15} aria-hidden="true" />
                    <input
                      id={inputId}
                      className="time-input"
                      type="time"
                      value={draft}
                      disabled={!prefs.remindersEnabled}
                      onChange={(event) => handleTimeChange(slot, event.target.value)}
                      onBlur={() => handleTimeBlur(slot)}
                      aria-invalid={!valid}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className={`setting-row setting-row--bordered ${
              !prefs.remindersEnabled || !notificationsSupported || notificationPermission === 'denied'
                ? 'is-disabled'
                : ''
            }`}
          >
            <div className="setting-row-copy">
              <span className="setting-row-title">Browser notifications</span>
              <span className="setting-row-desc">
                {!notificationsSupported
                  ? 'This browser does not support notifications. In-app nudges still work.'
                  : notificationPermission === 'denied'
                    ? 'Notifications are blocked in your browser settings. In-app nudges still work.'
                    : 'A system alert when a reminder time arrives, while Derma is open in a tab.'}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.browserNotifications && notificationPermission === 'granted'}
              aria-label="Browser notifications"
              className={`switch ${
                prefs.browserNotifications && notificationPermission === 'granted' ? 'is-on' : ''
              }`}
              disabled={
                !prefs.remindersEnabled ||
                !notificationsSupported ||
                notificationPermission === 'denied'
              }
              onClick={() => {
                void handleToggleNotifications();
              }}
            >
              <span className="switch-knob" />
            </button>
          </div>

          <p className="field-help">
            Derma has no server, so reminders are checked while the app is open in a tab. Browser
            alerts are optional; in-app nudges always work when reminders are on.
          </p>
        </section>

        <section className="card settings-card" aria-labelledby="settings-data-title">
          <div className="settings-card-head">
            <span className="settings-icon" aria-hidden="true">
              <Download size={19} />
            </span>
            <div>
              <h2 id="settings-data-title" className="section-title">
                Your data
              </h2>
              <p>Take a copy with you, or start fresh whenever you choose. Routines and product days are included.</p>
            </div>
          </div>

          <div className="data-row">
            <div className="data-row-copy">
              <span className="setting-row-title">Export data</span>
              <span className="setting-row-desc">
                Download a JSON file with your profile, products, routines, history, XP, journal
                notes, and settings. Progress photos stay in this browser and are not included.
              </span>
            </div>
            <button type="button" className="btn btn-secondary" onClick={handleExport}>
              <Download size={16} aria-hidden="true" />
              Export data
            </button>
          </div>

          <div className="data-row data-row--danger">
            <div className="data-row-copy">
              <span className="setting-row-title">Clear all data</span>
              <span className="setting-row-desc">
                Erase your profile, products, routines, history, XP, achievements, journal
                entries, and progress photos from this browser. This cannot be undone.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-danger-outline"
              onClick={() => setClearOpen(true)}
            >
              <Trash2 size={16} aria-hidden="true" />
              Clear all data
            </button>
          </div>
        </section>

        <section className="card settings-card" aria-labelledby="settings-privacy-title">
          <div className="settings-card-head">
            <span className="settings-icon" aria-hidden="true">
              <ShieldCheck size={19} />
            </span>
            <div>
              <h2 id="settings-privacy-title" className="section-title">
                Privacy, plainly said
              </h2>
              <p>Derma is private by design. There is no account and no server.</p>
            </div>
          </div>

          <ul className="privacy-list">
            <li>
              <Lock size={15} aria-hidden="true" />
              <span>
                Nothing you type is sent anywhere. Derma has no analytics, no tracking, and no
                third-party skincare database.
              </span>
            </li>
            <li>
              <Lock size={15} aria-hidden="true" />
              <span>
                Your profile, products, routines, completion history, XP, achievements, and
                journal notes live in this browser’s local storage.
              </span>
            </li>
            <li>
              <Lock size={15} aria-hidden="true" />
              <span>
                Progress photos are stored separately in this browser’s IndexedDB. They are
                never scored or analyzed, and they are not included in data exports.
              </span>
            </li>
            <li>
              <Lock size={15} aria-hidden="true" />
              <span>
                Clearing your browser data, or using Clear all data here, removes everything
                from this device. There is no cloud copy. Photos can also vary for reasons like
                lighting and angles, so they are for your reference only.
              </span>
            </li>
          </ul>

          <p className="privacy-footnote">
            Streak milestones to look forward to:{' '}
            {STREAK_MILESTONES.map((days, index) => (
              <span key={days}>
                {days}
                {index < STREAK_MILESTONES.length - 1 ? ' · ' : ''}
              </span>
            ))}{' '}
            days.
          </p>
        </section>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onClose={() => {
          if (!clearing) setClearOpen(false);
        }}
        onConfirm={() => {
          void handleClearAll();
        }}
        title="Clear all Derma data?"
        description={
          <>
            <strong>This cannot be undone.</strong> Your profile, products, routines, completion
            history, XP, achievements, journal entries, and progress photos on this browser will
            be permanently erased. Derma will return to its welcome screen.
          </>
        }
        confirmLabel="Clear everything"
        cancelLabel="Keep my data"
        busy={clearing}
      />
    </div>
  );
}
