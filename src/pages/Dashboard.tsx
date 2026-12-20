import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Flame,
  Plus,
  Snowflake,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { AchievementBadge, RoutineSlotIcon } from '../components/ui/IconBadges';
import { ProgressRing } from '../components/ui/ProgressRing';
import { useToast } from '../components/ui/Toast';
import {
  formatLongDate,
  getGreeting,
  isValidTimeString,
  weekdayInitial,
} from '../lib/dates';
import { STREAK_MILESTONES } from '../lib/gamification';
import { NUDGE_DISMISS_KEY } from '../lib/storage';
import { useNow } from '../hooks/useNow';
import { useDerma } from '../state/DermaContext';

export function Dashboard() {
  const { state, stats, todayKey, claimQuest } = useDerma();
  const { pushToast } = useToast();
  const now = useNow(30_000);
  // Remember dismissed nudges across page changes and reloads for the day.
  const [dismissedNudge, setDismissedNudge] = useState<string>(() => {
    try {
      return window.localStorage.getItem(NUDGE_DISMISS_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const dismissNudge = (key: string) => {
    setDismissedNudge(key);
    try {
      window.localStorage.setItem(NUDGE_DISMISS_KEY, key);
    } catch {
      // The dismissal still applies for this visit if storage is unavailable.
    }
  };

  const name = state.profile.name.trim() || 'Friend';
  const greeting = getGreeting(now);
  const dateLabel = formatLongDate(todayKey);
  const { today, week, level, quests, nextAchievement } = stats;
  const [justClaimed, setJustClaimed] = useState<string | null>(null);
  const hasProducts = today.totalSteps > 0;
  const hasShelfProducts = state.products.length > 0;
  const hasActiveAssignments = today.routines.some((info) => info.hasAssigned);
  const isRestDay = !hasProducts && hasActiveAssignments;
  const effectiveGoalLabel =
    week.goalDays >= 7
      ? 'every day'
      : `${week.goalDays} ${week.goalDays === 1 ? 'day' : 'days'} a week`;
  const claimedCount = quests.filter((quest) => quest.claimed).length;
  const firstName = name.split(/\s+/)[0] || name;

  // Every step that exists today is checked off. An empty routine does not
  // block this, so the copy never says "keep going" at 100%.
  const allStepsDone = hasProducts && today.completedSteps === today.totalSteps;

  let subtitle = 'A little care goes a long way.';
  if (today.totalSteps === 0) {
    if (isRestDay) {
      subtitle = 'No steps are scheduled for today. Enjoy your rest day.';
    } else if (hasShelfProducts) {
      subtitle =
        'Your active routine has no steps yet. Add a product for this routine or adjust your routine focus in Settings.';
    } else {
      subtitle = 'Let’s shape your ritual. Add a product you already own to begin.';
    }
  } else if (allStepsDone) {
    if (today.activeCount === 1) {
      subtitle = 'Today’s ritual is complete. Enjoy the rest of your day.';
    } else if (today.completedRoutines === today.activeCount) {
      subtitle = 'Both rituals are complete. That’s a full day of showing up.';
    } else {
      const emptyRoutine = today.routines.find((info) => info.total === 0);
      if (emptyRoutine) {
        const doneWord = emptyRoutine.slot === 'am' ? 'evening' : 'morning';
        const emptyWord = emptyRoutine.slot === 'am' ? 'morning' : 'evening';
        subtitle = `Your ${doneWord} ritual is complete. Your ${emptyWord} ritual ${
          emptyRoutine.hasAssigned ? 'is resting today' : 'has no steps yet'
        }.`;
      } else {
        subtitle = 'Today’s ritual is complete. Enjoy the rest of your day.';
      }
    }
  } else if (today.completedSteps > 0) {
    subtitle = `You’re ${today.stepPercent}% through today’s ritual. Keep going at your own pace.`;
  } else {
    const nextInfo = today.routines.find((info) => info.total > 0) ?? today.routines[0];
    subtitle = nextInfo
      ? `${nextInfo.slot === 'am' ? 'Morning' : 'Evening'} ritual is ready when you are.`
      : 'A little care goes a long way.';
  }

  let todayMessage = hasShelfProducts
    ? 'Your shelf has products, but none are in your active routine yet. Add a product for this routine to begin.'
    : 'Your ritual starts with a product you already own and love.';
  if (hasProducts) {
    if (allStepsDone) {
      todayMessage = 'Every step is checked off. Today’s ritual is complete.';
    } else if (today.completedSteps > 0) {
      todayMessage = 'You’re partway there. One step at a time is exactly enough.';
    } else {
      todayMessage = 'Take a slow breath and begin whenever you’re ready.';
    }
  } else if (isRestDay) {
    todayMessage = 'A rest day is part of the rhythm. Your next scheduled ritual will be ready when its day comes.';
  }

  const hasExampleProducts = state.products.some((product) => product.isExample);
  const { bank: freezeBank, maxBank: freezeMax } = stats.streakStatus;
  const freezeUsedDates = new Set(stats.streakStatus.usedDates);
  const freezeNote =
    freezeBank > 0
      ? `${freezeBank} ${freezeBank === 1 ? 'freeze' : 'freezes'} ready.`
      : 'No freezes ready right now.';
  let streakNote = `Complete a routine to begin your streak. ${freezeNote}`;
  if (stats.currentStreak > 0) {
    const nextMilestone =
      STREAK_MILESTONES.find((milestone) => stats.currentStreak < milestone) ?? null;
    if (nextMilestone) {
      const remainingDays = nextMilestone - stats.currentStreak;
      streakNote = `${remainingDays} ${remainingDays === 1 ? 'day' : 'days'} to a ${nextMilestone}-day milestone. ${freezeNote}`;
    } else {
      streakNote = `All streak milestones reached. ${freezeNote}`;
    }
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const dueRoutine = state.preferences.remindersEnabled
    ? today.routines.find((info) => {
        if (info.total === 0 || info.complete) return false;
        if (dismissedNudge === `${todayKey}:${info.slot}`) return false;
        const time = state.preferences.reminderTimes[info.slot];
        if (!isValidTimeString(time)) return false;
        const [hours, minutes] = time.split(':').map(Number);
        const diff = nowMinutes - (hours * 60 + minutes);
        return diff >= 0 && diff <= 240;
      })
    : undefined;

  const handleClaim = (questId: string) => {
    const result = claimQuest(questId);
    if (result.ok) {
      setJustClaimed(questId);
      window.setTimeout(() => {
        setJustClaimed((current) => (current === questId ? null : current));
      }, 950);
      pushToast(`Quest complete · +${result.xp} XP`, {
        tone: 'success',
        detail: result.title,
      });
    }
  };

  const remainingForGoal = Math.max(0, week.goalDays - week.activeDaysCount);
  const weekHasRestDays = week.days.some((day) => day.isRestDay);
  const weekChartLabel = `Daily routine completion this week: ${week.days
    .map((day) =>
      day.isRestDay ? `${weekdayInitial(day.key, 3)} rest day` : `${weekdayInitial(day.key, 3)} ${day.routinePercent}%`,
    )
    .join(', ')}.`;

  return (
    <div className="dashboard">
      <header className="dash-header">
        <div className="dash-header-copy">
          <span className="eyebrow">{dateLabel}</span>
          <h1 className="dash-greeting">
            {greeting}, {firstName}.
          </h1>
          <p className="dash-subtitle">{subtitle}</p>
        </div>
        {!hasProducts && !isRestDay ? (
          <Link to="/products?add=1" className="btn btn-primary">
            <Plus size={17} aria-hidden="true" />
            Add a product
          </Link>
        ) : null}
      </header>

      {hasExampleProducts ? (
        <div className="example-inline-note" role="note">
          <span className="example-inline-icon" aria-hidden="true">
            <Sparkles size={15} />
          </span>
          <p>
            <strong>Example routine.</strong> Your starter products are only an example.
            Delete them anytime and add your own.
          </p>
          <Link to="/products" className="text-link">
            Replace example
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {dueRoutine ? (
        <div className="reminder-banner" role="status">
          <span className="reminder-banner-icon" aria-hidden="true">
            <Bell size={18} />
          </span>
          <div className="reminder-banner-copy">
            <strong>
              A gentle nudge —{' '}
              {dueRoutine.slot === 'am'
                ? 'your morning ritual is waiting.'
                : 'time to wind down.'}
            </strong>
            <span>
              {dueRoutine.slot === 'am'
                ? 'A few quiet minutes is all it takes.'
                : 'Your evening ritual is ready when you are.'}
            </span>
          </div>
          <Link to={`/routine?slot=${dueRoutine.slot}`} className="btn btn-secondary btn-sm">
            Open ritual
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="icon-btn icon-btn--sm reminder-banner-close"
            aria-label="Dismiss reminder"
            onClick={() => dismissNudge(`${todayKey}:${dueRoutine.slot}`)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div className="mobile-pulse" aria-label="Today at a glance">
        <Link to="/progress" className="mobile-pulse-item mobile-pulse-item--streak">
          <Flame size={15} aria-hidden="true" />
          <strong>
            <AnimatedNumber value={stats.currentStreak} />
          </strong>
          <span>day streak</span>
        </Link>
        <Link to="/progress" className="mobile-pulse-item mobile-pulse-item--xp">
          <Zap size={15} aria-hidden="true" />
          <strong>
            <AnimatedNumber value={stats.totalXp} />
          </strong>
          <span>XP · Lv. {level.level}</span>
        </Link>
        <Link to="/progress" className="mobile-pulse-item mobile-pulse-item--rituals">
          <CheckCircle2 size={15} aria-hidden="true" />
          <strong>
            <AnimatedNumber value={stats.totalRoutines} />
          </strong>
          <span>routines done</span>
        </Link>
      </div>

      <div className="dash-grid">
        <section
          className={`card today-card dash-today ${allStepsDone ? 'is-complete' : ''} ${
            isRestDay ? 'is-rest' : ''
          }`}
          aria-labelledby="today-title"
        >
          <div className="card-head-row">
            <div>
              <span className="eyebrow">Today’s ritual</span>
              <h2 id="today-title" className="section-title">
                A moment for yourself
              </h2>
            </div>
            <span className="pill pill--sage">
              {isRestDay
                ? 'Rest day'
                : today.activeCount === 1
                  ? '1 ritual'
                  : `${today.activeCount} rituals`}
            </span>
          </div>

          <div className="today-body">
            <ProgressRing
              value={today.stepPercent}
              size={178}
              stroke={13}
              ariaLabel={
                hasProducts
                  ? `${today.stepPercent}% of today's routine steps complete, ${today.completedSteps} of ${today.totalSteps} steps`
                  : isRestDay
                    ? 'Rest day, no steps scheduled today'
                    : "0% of today's routine steps complete, no steps yet"
              }
            >
              <span className="ring-value">
                {today.stepPercent}
                <span className="ring-percent">%</span>
              </span>
              <span className="ring-caption">
                {hasProducts
                  ? `${today.completedSteps} of ${today.totalSteps} steps`
                  : isRestDay
                    ? 'Rest day'
                    : 'No steps yet'}
              </span>
            </ProgressRing>

            <div className="today-detail">
              <p className="today-message">{todayMessage}</p>
              <div className="quick-list">
                {today.routines.map((info) => (
                  <Link
                    key={info.slot}
                    to={`/routine?slot=${info.slot}`}
                    className={`quick-routine ${info.complete ? 'is-complete' : ''}`}
                  >
                    <span className={`quick-routine-icon quick-routine-icon--${info.slot}`}>
                      <RoutineSlotIcon slot={info.slot} size={19} />
                    </span>
                    <span className="quick-routine-copy">
                      <span className="quick-routine-title">
                        {info.slot === 'am' ? 'Morning ritual' : 'Evening ritual'}
                      </span>
                      <span className="quick-routine-meta">
                        {info.total === 0
                          ? info.hasAssigned
                            ? 'No steps today'
                            : 'No steps yet'
                          : info.complete
                            ? 'Complete'
                            : `${info.completedSteps} of ${info.total} steps`}
                      </span>
                    </span>
                    <span className={`quick-routine-status ${info.complete ? 'is-done' : ''}`}>
                      {info.complete ? (
                        <Check size={15} strokeWidth={2.6} aria-hidden="true" />
                      ) : (
                        <ChevronRight size={18} aria-hidden="true" />
                      )}
                    </span>
                  </Link>
                ))}
              </div>
              {isRestDay ? (
                <Link to="/products" className="btn btn-secondary today-empty-cta">
                  <CalendarDays size={16} aria-hidden="true" />
                  Adjust routine days
                </Link>
              ) : !hasProducts ? (
                <Link to="/products?add=1" className="btn btn-primary today-empty-cta">
                  <Plus size={16} aria-hidden="true" />
                  {hasShelfProducts ? 'Add a product' : 'Add your first product'}
                </Link>
              ) : null}
            </div>
          </div>

          <div className="today-foot">
            <span className="today-foot-label">
              <CheckCircle2 size={15} aria-hidden="true" />
              Total routines completed
            </span>
            <strong className="today-foot-value">
              {stats.totalRoutines.toLocaleString('en-US')}
            </strong>
          </div>
        </section>

        <div className="dash-stack">
          <section className="card streak-card" aria-labelledby="streak-title">
            <div className="card-head-row">
              <span className="card-label">
                <span className="label-icon label-icon--warm" aria-hidden="true">
                  <Flame size={16} />
                </span>
                <span id="streak-title">Current streak</span>
              </span>
              <Link to="/progress" className="text-link">
                History
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
            <div className="streak-body">
              <div className="streak-number-wrap">
                <span className="big-number">
                  <AnimatedNumber value={stats.currentStreak} />
                </span>
                <span className="big-number-unit">
                  {stats.currentStreak === 1 ? 'day' : 'days'}
                </span>
              </div>
              <div className="streak-week" role="group" aria-label="This week">
                {week.days.map((day) => {
                  const isFrozenDay = freezeUsedDates.has(day.key) && !day.activeDay;
                  return (
                    <div
                      key={day.key}
                      role="img"
                      aria-label={`${weekdayInitial(day.key, 3)}: ${
                        day.activeDay
                          ? 'routine complete'
                          : isFrozenDay
                            ? 'covered by streak freeze'
                            : day.isRestDay
                              ? 'rest day'
                              : day.isFuture
                                ? 'upcoming'
                                : 'not logged'
                      }`}
                      title={isFrozenDay ? 'Freeze used' : day.isRestDay ? 'Rest day' : undefined}
                      className={`streak-day ${day.activeDay ? 'is-done' : ''} ${
                        day.isToday ? 'is-today' : ''
                      } ${day.isFuture ? 'is-future' : ''} ${
                        day.isRestDay && !day.activeDay ? 'is-rest' : ''
                      } ${isFrozenDay ? 'is-frozen' : ''}`}
                    >
                      <span className="streak-day-label">{weekdayInitial(day.key)}</span>
                      <span className="streak-day-dot" aria-hidden="true">
                        {day.activeDay ? (
                          <Check size={11} strokeWidth={3} />
                        ) : isFrozenDay ? (
                          <Snowflake size={11} strokeWidth={2.4} />
                        ) : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            <p className="card-note">{streakNote}</p>
            <div className="streak-freeze-row">
              <span className="streak-freeze-chip">
                <Snowflake size={12} aria-hidden="true" />
                {freezeBank} of {freezeMax} freezes ready
              </span>
              <Link to="/progress" className="text-link">
                Streak protection
                <ArrowRight size={12} aria-hidden="true" />
              </Link>
            </div>
          </section>

          <section className="card xp-card" aria-labelledby="xp-title">
            <div className="card-head-row">
              <span className="card-label">
                <span className="label-icon label-icon--gold" aria-hidden="true">
                  <Zap size={16} />
                </span>
                <span id="xp-title">Level {level.level}</span>
              </span>
              <span className="xp-total">
                <strong>
                  <AnimatedNumber value={stats.totalXp} />
                </strong>{' '}
                XP
              </span>
            </div>
            <div className="xp-level-row">
              <h3 className="xp-level-name">{level.name}</h3>
              <span className="pill pill--soft">Lv. {level.level}</span>
            </div>
            <div
              className="progress-bar"
              role="progressbar"
              aria-label={
                level.nextLevel
                  ? `Progress to level ${level.nextLevel.level}, ${level.nextLevel.name}`
                  : 'Highest level reached'
              }
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={level.progressPercent}
            >
              <span
                className="progress-bar-fill progress-bar-fill--gold"
                style={{ width: `${level.progressPercent}%` }}
              />
            </div>
            <p className="card-note">
              {level.nextLevel
                ? `${level.xpToNext.toLocaleString('en-US')} XP to Level ${level.nextLevel.level} · ${level.nextLevel.name}`
                : 'You’ve reached the highest level. A rare kind of consistency.'}
            </p>
          </section>
        </div>

        <section className="card quests-card dash-quests" aria-labelledby="quests-title">
          <div className="card-head-row">
            <div>
              <span className="eyebrow">Daily quests</span>
              <h2 id="quests-title" className="section-title">
                Small wins for today
              </h2>
            </div>
            <span className="pill pill--soft">
              {claimedCount}/{quests.length} claimed
            </span>
          </div>

          <div className="quest-list">
            {quests.map((quest) => {
              const percent = Math.round(
                (Math.min(quest.current, quest.target) / quest.target) * 100,
              );
              return (
                <div
                  key={quest.id}
                  className={`quest-row ${quest.done ? 'is-done' : ''} ${
                    quest.claimed ? 'is-claimed' : ''
                  } ${justClaimed === quest.id ? 'is-just-claimed' : ''}`}
                >
                  <span className="quest-marker" aria-hidden="true">
                    {quest.claimed || quest.done ? <Check size={13} strokeWidth={3} /> : null}
                  </span>
                  <div className="quest-main">
                    <div className="quest-head">
                      <span className="quest-title">{quest.title}</span>
                      <span className="xp-chip">+{quest.xp} XP</span>
                    </div>
                    <p className="quest-description">{quest.description}</p>
                    <div className="quest-progress-row">
                      <div
                        className="progress-bar progress-bar--thin"
                        role="progressbar"
                        aria-label={`${quest.title} progress`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent}
                      >
                        <span className="progress-bar-fill" style={{ width: `${percent}%` }} />
                      </div>
                      <span className="quest-count">
                        {Math.min(quest.current, quest.target)}/{quest.target}
                      </span>
                    </div>
                  </div>
                  <div className="quest-action">
                    {quest.claimed ? (
                      <span className="quest-claimed">
                        <Check size={13} strokeWidth={2.6} aria-hidden="true" />
                        Claimed
                      </span>
                    ) : quest.done ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleClaim(quest.id)}
                      >
                        Claim
                      </button>
                    ) : (
                      <span className="quest-state">
                        {quest.current > 0 ? 'In progress' : 'To do'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card weekly-card dash-weekly" aria-labelledby="weekly-title">
          <div className="card-head-row">
            <div>
              <span className="eyebrow">Weekly consistency</span>
              <h2 id="weekly-title" className="section-title">
                Your week so far
              </h2>
            </div>
            <span className={`pill ${week.goalMet ? 'pill--sage' : 'pill--soft'}`}>
              {week.goalMet ? (
                <>
                  <Check size={12} strokeWidth={3} aria-hidden="true" />
                  Goal met
                </>
              ) : (
                `${week.goalPercent}%`
              )}
            </span>
          </div>

          <div className="week-chart" role="img" aria-label={weekChartLabel}>
            {week.days.map((day) => {
              const barHeight = day.isFuture || day.isRestDay ? 0 : Math.max(day.routinePercent, 5);
              return (
                <div
                  key={day.key}
                  className={`week-col ${day.isToday ? 'is-today' : ''} ${
                    day.activeDay ? 'is-active' : ''
                  } ${day.isFuture ? 'is-future' : ''} ${day.isRestDay ? 'is-rest' : ''}`}
                >
                  <span className="week-bar-value">
                    {day.isFuture ? '\u00A0' : day.isRestDay ? 'Rest' : `${day.routinePercent}%`}
                  </span>
                  <div className="week-bar-track">
                    {!day.isFuture && !day.isRestDay ? (
                      <div
                        className="week-bar"
                        style={{ height: `${barHeight}%` }}
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                  <span className="week-day-label">{weekdayInitial(day.key)}</span>
                </div>
              );
            })}
          </div>

          <div className="weekly-goal">
            <div className="weekly-goal-row">
              <span className="weekly-goal-label">Weekly goal</span>
              <span className="weekly-goal-value">
                {Math.min(week.activeDaysCount, week.goalDays)} of {week.goalDays} days
              </span>
            </div>
            <div
              className="progress-bar progress-bar--thin"
              role="progressbar"
              aria-label="Weekly goal progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={week.goalPercent}
            >
              <span
                className="progress-bar-fill"
                style={{ width: `${week.goalPercent}%` }}
              />
            </div>
            <p className="card-note">
              {week.goalMet
                ? 'Weekly goal complete. Anything more is a bonus.'
                : `${remainingForGoal} more ${remainingForGoal === 1 ? 'day' : 'days'} toward your ${effectiveGoalLabel} goal.${weekHasRestDays ? ' Rest days are not counted.' : ''}`}
            </p>
          </div>
        </section>

        <section className="card milestone-card dash-milestone" aria-labelledby="milestone-title">
          <div className="card-head-row">
            <span className="eyebrow">Next milestone</span>
            <Link to="/progress#achievements" className="text-link">
              All
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          {nextAchievement ? (
            <div className="milestone-body">
              <div className="milestone-badge">
                <AchievementBadge icon={nextAchievement.icon} unlocked={false} size="lg" />
              </div>
              <h2 id="milestone-title" className="milestone-title">
                {nextAchievement.title}
              </h2>
              <p className="milestone-description">{nextAchievement.description}</p>
              <div
                className="progress-bar progress-bar--thin"
                role="progressbar"
                aria-label={`${nextAchievement.title} progress`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={nextAchievement.percent}
              >
                <span
                  className="progress-bar-fill progress-bar-fill--gold"
                  style={{ width: `${nextAchievement.percent}%` }}
                />
              </div>
              <div className="milestone-meta">
                <span>
                  {nextAchievement.cappedProgress} of {nextAchievement.target}
                </span>
                <span>{nextAchievement.percent}%</span>
              </div>
            </div>
          ) : (
            <div className="milestone-body">
              <div className="milestone-badge">
                <AchievementBadge icon="crown" unlocked size="lg" />
              </div>
              <h2 id="milestone-title" className="milestone-title">
                Every milestone unlocked
              </h2>
              <p className="milestone-description">
                A remarkable collection of steady days. Your ritual is truly yours.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
