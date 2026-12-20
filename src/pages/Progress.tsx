import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Lock,
  Snowflake,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { AchievementBadge, RoutineSlotIcon } from '../components/ui/IconBadges';
import { PageHeader } from '../components/ui/PageHeader';
import { getActiveRoutines } from '../lib/catalog';
import {
  addDays,
  firstWeekdayOffset,
  formatLongDate,
  formatMediumDate,
  formatMonthYear,
  formatShortDate,
  formatWeekRange,
  fromDateKey,
  getMonthDayKeys,
  startOfWeek,
  toDateKey,
} from '../lib/dates';
import {
  FREEZE_EARN_INTERVAL,
  STARTING_STREAK_FREEZES,
  getRoutineCompletionForWeek,
  getRoutineProducts,
  getStreakMilestoneState,
  getXpForDay,
  type AchievementView,
} from '../lib/gamification';
import type { RoutineSlot } from '../lib/types';
import { useDerma } from '../state/DermaContext';

const WEEKDAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

interface WeekDatum {
  startKey: string;
  isCurrent: boolean;
  chartLabel: string;
  routinesDone: number;
  routinesPossible: number;
  percent: number;
}

export function Progress() {
  const { state, stats, todayKey } = useDerma();
  const todayDate = fromDateKey(todayKey);
  const activeRoutines = getActiveRoutines(state.preferences.routineScope);
  const hasAssignedFor = (slot: RoutineSlot): boolean =>
    getRoutineProducts(state, slot).length > 0;
  const hasScheduleSetup = activeRoutines.some((slot) => hasAssignedFor(slot));
  const isScheduledFor = (slot: RoutineSlot, key: string): boolean =>
    getRoutineProducts(state, slot, key).length > 0;

  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [selectedDay, setSelectedDay] = useState(todayKey);

  const isViewingCurrentMonth =
    viewYear === todayDate.getFullYear() && viewMonth === todayDate.getMonth();
  const monthLabel = formatMonthYear(viewYear, viewMonth);
  const firstOffset = firstWeekdayOffset(viewYear, viewMonth);
  const dayKeys = getMonthDayKeys(viewYear, viewMonth);

  const monthRoutineCount = useMemo(
    () =>
      dayKeys.reduce((total, key) => {
        const day = state.days[key];
        return total + (day?.am?.completed ? 1 : 0) + (day?.pm?.completed ? 1 : 0);
      }, 0),
    [dayKeys, state.days],
  );

  const weeklyData = useMemo<WeekDatum[]>(() => {
    const currentWeekStart = startOfWeek(todayKey);
    return Array.from({ length: 8 }, (_, index) => {
      const weeksAgo = 7 - index;
      const startKey = addDays(currentWeekStart, -7 * weeksAgo);
      const summary = getRoutineCompletionForWeek(state, startKey, todayKey);
      return {
        startKey,
        isCurrent: weeksAgo === 0,
        chartLabel: weeksAgo === 0 ? 'This wk' : formatShortDate(startKey),
        ...summary,
      };
    });
  }, [state, todayKey]);

  const selectedLog = state.days[selectedDay];
  const selectedXp = getXpForDay(state, selectedDay);
  const detailSlots = (['am', 'pm'] as RoutineSlot[]).filter(
    (slot) => activeRoutines.includes(slot) || Boolean(selectedLog?.[slot]),
  );
  const selectedHasActivity = detailSlots.some((slot) => {
    const log = selectedLog?.[slot];
    return Boolean(log && (log.completed || log.checked.length > 0));
  });
  const selectedDayHasAnyLog = Boolean(
    selectedLog?.am || selectedLog?.pm || (selectedLog?.questClaims && Object.keys(selectedLog.questClaims).length > 0),
  );
  const streakStatus = stats.streakStatus;
  const freezeUsedDates = useMemo(() => new Set(streakStatus.usedDates), [streakStatus.usedDates]);
  const selectedIsFrozen = freezeUsedDates.has(selectedDay) && !selectedHasActivity;

  const changeMonth = (delta: number) => {
    const target = new Date(viewYear, viewMonth + delta, 1, 12);
    const currentFirst = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1, 12);
    if (target.getTime() > currentFirst.getTime()) return;
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
    const targetIsCurrent =
      target.getFullYear() === todayDate.getFullYear() &&
      target.getMonth() === todayDate.getMonth();
    setSelectedDay(
      targetIsCurrent
        ? todayKey
        : toDateKey(new Date(target.getFullYear(), target.getMonth(), 1, 12)),
    );
  };

  const goToCurrentMonth = () => {
    setViewYear(todayDate.getFullYear());
    setViewMonth(todayDate.getMonth());
    setSelectedDay(todayKey);
  };

  const milestones = getStreakMilestoneState(stats.longestStreak);
  const nextMilestone = milestones.find((milestone) => milestone.isNext);
  const unlockedAchievements = stats.achievements.filter((achievement) => achievement.unlocked);
  const recentWeeks = [...weeklyData].reverse().slice(0, 4);
  const historyChartLabel = `Weekly routine completion for the last eight weeks: ${weeklyData
    .map((week) => `${week.isCurrent ? 'this week' : formatShortDate(week.startKey)} ${week.percent}%`)
    .join(', ')}.`;
  const level = stats.level;
  const bank = streakStatus.bank;
  const maxBank = streakStatus.maxBank;
  const daysIntoFreezeBlock = streakStatus.bankFull
    ? FREEZE_EARN_INTERVAL
    : FREEZE_EARN_INTERVAL - streakStatus.daysToNextFreeze;
  const freezeProgressPercent = Math.round(
    (daysIntoFreezeBlock / FREEZE_EARN_INTERVAL) * 100,
  );
  const recentFreezeUses = [...streakStatus.usedDates].reverse();

  return (
    <div className="progress-page">
      <PageHeader
        eyebrow="Progress"
        title="Your consistency, in view."
        subtitle="A calm look at the habits you’re building — not a judgment of your skin. Every marker here is about showing up."
      />

      <div className="stat-strip">
        <section className="card stat-card" aria-label="Current streak">
          <div className="stat-card-top">
            <span className="label-icon label-icon--warm" aria-hidden="true">
              <Flame size={17} />
            </span>
            <span className="stat-label">Current streak</span>
          </div>
          <div className="stat-value-row">
            <span className="stat-value">
              <AnimatedNumber value={stats.currentStreak} />
            </span>
            <span className="stat-unit">{stats.currentStreak === 1 ? 'day' : 'days'}</span>
          </div>
          <p className="stat-note">
            {bank} of {maxBank} freezes ready.
          </p>
        </section>

        <section className="card stat-card" aria-label="Longest streak">
          <div className="stat-card-top">
            <span className="label-icon label-icon--gold" aria-hidden="true">
              <Trophy size={17} />
            </span>
            <span className="stat-label">Longest streak</span>
          </div>
          <div className="stat-value-row">
            <span className="stat-value">
              <AnimatedNumber value={stats.longestStreak} />
            </span>
            <span className="stat-unit">{stats.longestStreak === 1 ? 'day' : 'days'}</span>
          </div>
          <p className="stat-note">Your personal best so far.</p>
        </section>

        <section className="card stat-card" aria-label="Routines completed">
          <div className="stat-card-top">
            <span className="label-icon label-icon--sage" aria-hidden="true">
              <CheckCircle2 size={17} />
            </span>
            <span className="stat-label">Routines completed</span>
          </div>
          <div className="stat-value-row">
            <span className="stat-value">
              <AnimatedNumber value={stats.totalRoutines} />
            </span>
            <span className="stat-unit">total</span>
          </div>
          <p className="stat-note">Every full routine counts once.</p>
        </section>

        <section className="card stat-card" aria-label="Total XP and level">
          <div className="stat-card-top">
            <span className="label-icon label-icon--gold" aria-hidden="true">
              <Zap size={17} />
            </span>
            <span className="stat-label">Total XP</span>
          </div>
          <div className="stat-value-row">
            <span className="stat-value">
              <AnimatedNumber value={stats.totalXp} />
            </span>
            <span className="stat-unit">XP</span>
          </div>
          <p className="stat-note">
            Level {level.level} · {level.name}
          </p>
        </section>
      </div>

      <section
        className="card streak-protection"
        id="streak-protection"
        aria-labelledby="streak-protection-title"
      >
        <div className="freeze-main">
          <div className="freeze-head">
            <span className="freeze-emblem" aria-hidden="true">
              <Snowflake size={20} />
            </span>
            <div className="freeze-head-copy">
              <span className="eyebrow">Streak</span>
              <h2 id="streak-protection-title" className="section-title">
                Streak protection
              </h2>
            </div>
            <span className={`pill ${bank > 0 ? 'pill--freeze' : 'pill--soft'}`}>
              {bank} of {maxBank} ready
            </span>
          </div>
          <p className="freeze-lead">
            Life happens. A streak freeze quietly covers one missed scheduled day, so a
            rough day does not wipe out your progress. Freezes are used automatically.
          </p>

          <div
            className="freeze-bank"
            role="group"
            aria-label={`${bank} of ${maxBank} streak freezes ready`}
          >
            <div className="freeze-slots" aria-hidden="true">
              {Array.from({ length: maxBank }, (_, index) => (
                <span
                  key={index}
                  className={`freeze-slot ${index < bank ? 'is-ready' : ''}`}
                >
                  <Snowflake size={19} strokeWidth={2.2} />
                </span>
              ))}
            </div>
            <div className="freeze-bank-copy">
              <strong>
                {bank} {bank === 1 ? 'freeze' : 'freezes'} ready
              </strong>
              <span>
                {bank === 0
                  ? 'Earn one on your next 7-day streak.'
                  : bank >= maxBank
                    ? 'Your bank is full. Use one, then 7 streak days earn it back.'
                    : 'Each freeze covers one missed scheduled day.'}
              </span>
            </div>
          </div>

          <div className="freeze-progress">
            <div className="freeze-progress-head">
              <span>
                {streakStatus.bankFull
                  ? 'Freeze bank full'
                  : `Next freeze in ${streakStatus.daysToNextFreeze} streak ${
                      streakStatus.daysToNextFreeze === 1 ? 'day' : 'days'
                    }`}
              </span>
              <span>
                {streakStatus.bankFull
                  ? `${bank} of ${maxBank} held`
                  : `${daysIntoFreezeBlock} of ${FREEZE_EARN_INTERVAL} streak days`}
              </span>
            </div>
            <div
              className="progress-bar progress-bar--thin freeze-bar"
              role="progressbar"
              aria-label="Progress to next streak freeze"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={freezeProgressPercent}
            >
              <span
                className={`progress-bar-fill freeze-bar-fill ${
                  streakStatus.bankFull ? 'is-full' : ''
                }`}
                style={{ width: `${freezeProgressPercent}%` }}
              />
            </div>
            <p className="freeze-progress-note">
              {streakStatus.bankFull
                ? 'Your freezes are safe in the bank. Once you use one, 7 streak days can earn a replacement.'
                : streakStatus.current === 0
                  ? 'Complete a routine to start or restart your streak and work toward a new freeze.'
                  : `Reach a ${streakStatus.nextFreezeAtStreak}-day streak to earn 1 more freeze.`}
            </p>
          </div>
        </div>

        <div className="freeze-side">
          <div className="freeze-rules">
            <h3 className="field-label">How freezes work</h3>
            <ul className="freeze-rule-list">
              <li>
                <strong>Start with {STARTING_STREAK_FREEZES} freezes.</strong> Hold up to{' '}
                {maxBank} at a time.
              </li>
              <li>
                <strong>Missed scheduled day?</strong> One freeze covers it automatically.
                Rest days never use a freeze.
              </li>
              <li>
                <strong>Build a 7-day streak.</strong> Each 7-day streak block earns 1 more
                freeze while your bank has room.
              </li>
            </ul>
          </div>
          <div className="freeze-history">
            <div className="freeze-history-head">
              <h3 className="field-label">Freeze history</h3>
              <span className="pill pill--soft">{streakStatus.used} used</span>
            </div>
            {recentFreezeUses.length === 0 ? (
              <p className="freeze-history-empty">
                No freezes used yet. Your streak has stayed steady all on its own.
              </p>
            ) : (
              <>
                <ul className="freeze-history-list">
                  {recentFreezeUses.slice(0, 5).map((key) => (
                    <li key={key} className="freeze-history-chip">
                      <Snowflake size={12} aria-hidden="true" />
                      {formatMediumDate(key)}
                    </li>
                  ))}
                </ul>
                <p className="freeze-history-note">
                  {recentFreezeUses.length > 5
                    ? `Latest 5 of ${recentFreezeUses.length} covered days.`
                    : recentFreezeUses.length === 1
                      ? 'A freeze covered this missed day so the streak stayed safe.'
                      : 'Each of these missed days was covered by a freeze.'}
                  {streakStatus.earned > 0
                    ? ` ${streakStatus.earned} ${
                        streakStatus.earned === 1 ? 'freeze' : 'freezes'
                      } earned from streaks so far.`
                    : ''}
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="progress-grid">
        <section className="card calendar-card" aria-labelledby="calendar-title">
          <div className="calendar-head">
            <div>
              <span className="eyebrow">Consistency calendar</span>
              <h2 id="calendar-title" className="section-title calendar-month">
                {monthLabel}
              </h2>
            </div>
            <div className="calendar-nav">
              {!isViewingCurrentMonth ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={goToCurrentMonth}>
                  This month
                </button>
              ) : null}
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                aria-label="Previous month"
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                aria-label="Next month"
                disabled={isViewingCurrentMonth}
                onClick={() => changeMonth(1)}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="calendar-summary">
            {monthRoutineCount === 0
              ? 'No routines completed this month yet.'
              : `${monthRoutineCount} ${monthRoutineCount === 1 ? 'routine' : 'routines'} completed this month.`}
          </p>

          <div className="calendar-grid-wrap">
            <div className="calendar-weekdays" aria-hidden="true">
              {WEEKDAY_LABELS.map((label, index) => (
                <span key={`${label}-${index}`}>{label}</span>
              ))}
            </div>
            <div className="calendar-grid" role="group" aria-label={`${monthLabel} calendar`}>
              {Array.from({ length: firstOffset }, (_, index) => (
                <span
                  key={`blank-${index}`}
                  className="cal-day cal-day--blank"
                  aria-hidden="true"
                />
              ))}
              {dayKeys.map((key) => {
                const dayNumber = Number(key.slice(8, 10));
                const dayLog = state.days[key];
                const amDone = Boolean(dayLog?.am?.completed);
                const pmDone = Boolean(dayLog?.pm?.completed);
                const hasActivity = amDone || pmDone;
                const amExpected = activeRoutines.includes('am') && isScheduledFor('am', key);
                const pmExpected = activeRoutines.includes('pm') && isScheduledFor('pm', key);
                const amAssigned = hasAssignedFor('am');
                const pmAssigned = hasAssignedFor('pm');
                const isRestDay =
                  hasScheduleSetup && !hasActivity && !amExpected && !pmExpected;
                const isToday = key === todayKey;
                const isFuture = key > todayKey;
                const isSelected = key === selectedDay;
                const isFrozen = freezeUsedDates.has(key) && !hasActivity;

                if (isFuture) {
                  return (
                    <span
                      key={key}
                      className="cal-day cal-day--future"
                      aria-hidden="true"
                    >
                      <span className="cal-day-number">{dayNumber}</span>
                    </span>
                  );
                }

                const parts = [formatLongDate(key)];
                if (isFrozen) parts.push('covered by streak freeze');
                if (!hasScheduleSetup || amExpected) {
                  parts.push(amDone ? 'morning routine completed' : 'morning routine not completed');
                } else if (!amDone) {
                  parts.push(amAssigned ? 'morning rest day' : 'morning no steps yet');
                }
                if (!hasScheduleSetup || pmExpected) {
                  parts.push(pmDone ? 'evening routine completed' : 'evening routine not completed');
                } else if (!pmDone) {
                  parts.push(pmAssigned ? 'evening rest day' : 'evening no steps yet');
                }
                if (isRestDay) parts.push('rest day');
                if (isToday) parts.push('today');

                return (
                  <button
                    key={key}
                    type="button"
                    className={`cal-day ${hasActivity ? 'has-activity' : ''} ${
                      amDone && pmDone ? 'both-done' : ''
                    } ${isRestDay ? 'is-rest' : ''} ${isFrozen ? 'is-frozen' : ''} ${
                      isToday ? 'is-today' : ''
                    } ${isSelected ? 'is-selected' : ''}`}
                    aria-label={parts.join(', ')}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedDay(key)}
                  >
                    <span className="cal-day-number">{dayNumber}</span>
                    <span className="cal-day-dots" aria-hidden="true">
                      {isFrozen ? (
                        <Snowflake size={11} strokeWidth={2.4} className="cal-freeze-icon" />
                      ) : (
                        <>
                          {amDone ? <i className="cal-dot cal-dot--am" /> : null}
                          {pmDone ? <i className="cal-dot cal-dot--pm" /> : null}
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="calendar-legend">
            <span className="legend-item">
              <i className="cal-dot cal-dot--am" aria-hidden="true" />
              Morning completed
            </span>
            <span className="legend-item">
              <i className="cal-dot cal-dot--pm" aria-hidden="true" />
              Evening completed
            </span>
            <span className="legend-item legend-item--freeze">
              <Snowflake size={12} aria-hidden="true" />
              Freeze used
            </span>
            <span className="legend-item legend-item--grace">
              Missed days use a freeze automatically
            </span>
          </div>

          <div className="cal-detail" aria-live="polite">
            <div className="cal-detail-head">
              <div>
                <span className="eyebrow">
                  {selectedDay === todayKey ? 'Today’s note' : 'Selected day'}
                </span>
                <h3 className="cal-detail-title">{formatLongDate(selectedDay)}</h3>
              </div>
              <div className="cal-detail-pills">
                {selectedIsFrozen ? (
                  <span className="pill pill--freeze">
                    <Snowflake size={12} aria-hidden="true" />
                    Freeze used
                  </span>
                ) : null}
                <span className="pill pill--soft">
                  {selectedXp > 0 ? `+${selectedXp} XP` : '0 XP'}
                </span>
              </div>
            </div>
            <div className="cal-detail-routines">
              {detailSlots.map((slot) => {
                const log = selectedLog?.[slot];
                const completed = Boolean(log?.completed);
                const checkedCount = log?.checked.length ?? 0;
                const isActive = activeRoutines.includes(slot);
                const slotScheduled = isScheduledFor(slot, selectedDay);
                const slotAssigned = hasAssignedFor(slot);
                const status = completed
                  ? 'Complete'
                  : checkedCount > 0
                    ? `${checkedCount} ${checkedCount === 1 ? 'step' : 'steps'} checked`
                    : !slotAssigned
                      ? 'No steps yet'
                      : hasScheduleSetup && !slotScheduled
                        ? 'Rest day'
                        : 'Not logged';
                return (
                  <div
                    key={slot}
                    className={`cal-detail-item ${completed ? 'is-done' : ''}`}
                  >
                    <span className={`cal-detail-icon cal-detail-icon--${slot}`}>
                      <RoutineSlotIcon slot={slot} size={17} />
                    </span>
                    <div className="cal-detail-copy">
                      <strong>{slot === 'am' ? 'Morning routine' : 'Evening routine'}</strong>
                      <span>
                        {status}
                        {!isActive ? ' · Paused now' : ''}
                      </span>
                    </div>
                    {completed ? (
                      <span className="cal-detail-check" aria-label="Completed">
                        <Check size={14} strokeWidth={2.8} aria-hidden="true" />
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
            {!selectedHasActivity ? (
              <p className="cal-detail-empty">
                {selectedDay === todayKey
                  ? hasScheduleSetup &&
                    activeRoutines.every((slot) => !isScheduledFor(slot, selectedDay))
                    ? 'Today is a rest day. No steps are scheduled.'
                    : 'Today is still open. Your ritual is waiting whenever you’re ready.'
                  : hasScheduleSetup &&
                      activeRoutines.every((slot) => !isScheduledFor(slot, selectedDay))
                    ? 'No steps were scheduled on this day. Rest is part of the rhythm too.'
                    : selectedIsFrozen
                      ? 'A streak freeze covered this day, so your streak stayed safe. Freezes are used automatically on missed scheduled days.'
                      : selectedDayHasAnyLog
                        ? 'A little progress was logged here, but no routine was finished. Every step still counts.'
                        : 'No steps logged on this day. Rest days are part of the rhythm too.'}
              </p>
            ) : null}
          </div>

          <div className="streak-milestones">
            <div className="streak-milestones-head">
              <span className="field-label">Streak milestones</span>
              <span className="streak-milestones-next">
                {nextMilestone
                  ? `Next: ${nextMilestone.days} days`
                  : 'All six milestones earned'}
              </span>
            </div>
            <div className="milestone-track">
              <span className="milestone-line" aria-hidden="true" />
              {milestones.map((milestone) => (
                <div
                  key={milestone.days}
                  className={`milestone-step ${milestone.earned ? 'is-earned' : ''} ${
                    milestone.isNext ? 'is-next' : ''
                  }`}
                  title={`${milestone.days}-day milestone: ${
                    milestone.earned ? 'earned' : milestone.isNext ? 'next' : 'upcoming'
                  }`}
                >
                  <span
                    className="milestone-node"
                    aria-label={`${milestone.days}-day streak milestone, ${
                      milestone.earned ? 'earned' : milestone.isNext ? 'next' : 'upcoming'
                    }`}
                  >
                    {milestone.earned ? (
                      <Check size={17} strokeWidth={2.8} aria-hidden="true" />
                    ) : (
                      <span aria-hidden="true">{milestone.days}</span>
                    )}
                  </span>
                  <span className="milestone-label">
                    {milestone.earned ? 'Earned' : `${milestone.days}d`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="progress-side">
          <section className="card history-card" aria-labelledby="history-title">
            <div className="card-head-row">
              <div>
                <span className="eyebrow">Weekly overview</span>
                <h2 id="history-title" className="section-title">
                  Routine completion
                </h2>
              </div>
              <span className="pill pill--soft">Last 8 weeks</span>
            </div>

            <div className="history-chart" role="img" aria-label={historyChartLabel}>
              {weeklyData.map((week) => (
                <div
                  key={week.startKey}
                  className={`history-col ${week.isCurrent ? 'is-current' : ''}`}
                >
                  <span className="history-value">{week.percent}%</span>
                  <div className="history-track">
                    <div
                      className="history-bar"
                      style={{ height: `${Math.max(week.percent, 3)}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="history-label">{week.chartLabel}</span>
                </div>
              ))}
            </div>

            <div className="week-breakdown">
              {recentWeeks.map((week, index) => (
                <div key={week.startKey} className="week-breakdown-row">
                  <div className="week-breakdown-copy">
                    <strong>
                      {index === 0
                        ? 'This week'
                        : index === 1
                          ? 'Last week'
                          : formatWeekRange(week.startKey)}
                    </strong>
                    <span>
                      {week.routinesDone} of {week.routinesPossible}{' '}
                      {week.routinesPossible === 1 ? 'routine' : 'routines'}
                    </span>
                  </div>
                  <div
                    className="progress-bar progress-bar--thin week-breakdown-meter"
                    role="progressbar"
                    aria-label={`${index === 0 ? 'This week' : formatWeekRange(week.startKey)} completion`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={week.percent}
                  >
                    <span
                      className="progress-bar-fill"
                      style={{ width: `${week.percent}%` }}
                    />
                  </div>
                  <span className="week-breakdown-value">{week.percent}%</span>
                </div>
              ))}
            </div>

            <p className="card-note history-note">
              Completion compares routines you finished with the routines scheduled on each day.
              Rest days are not counted. The current week counts days up to today.
            </p>
          </section>

          <section className="card level-card" aria-labelledby="level-title">
            <div className="card-head-row">
              <div>
                <span className="eyebrow">Your level</span>
                <h2 id="level-title" className="section-title">
                  Level {level.level} · {level.name}
                </h2>
              </div>
              <span className="level-medallion" aria-hidden="true">
                <Sparkles size={15} />
                {level.level}
              </span>
            </div>
            <p className="level-blurb">{level.blurb}</p>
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
            <div className="level-meta">
              <span>
                {level.nextLevel
                  ? `${level.xpToNext.toLocaleString('en-US')} XP to Level ${level.nextLevel.level} · ${level.nextLevel.name}`
                  : 'Top level reached'}
              </span>
              <span>{stats.totalXp.toLocaleString('en-US')} XP</span>
            </div>
          </section>
        </div>
      </div>

      <section
        id="achievements"
        className="card achievements-card"
        aria-labelledby="achievements-title"
      >
        <div className="achievements-head">
          <div>
            <span className="eyebrow">Achievements</span>
            <h2 id="achievements-title" className="section-title">
              Milestones worth pausing for
            </h2>
            <p className="achievements-lead">
              Every badge unlocks from real activity in your ritual. Nothing here is based on
              appearance.
            </p>
          </div>
          <span className="pill pill--sage">
            {unlockedAchievements.length} of {stats.achievements.length} unlocked
          </span>
        </div>

        <div className="achievement-grid">
          {stats.achievements.map((achievement: AchievementView) => (
            <article
              key={achievement.id}
              className={`achievement-card ${achievement.unlocked ? 'is-unlocked' : 'is-locked'}`}
            >
              <div className="achievement-card-top">
                <AchievementBadge
                  icon={achievement.icon}
                  unlocked={achievement.unlocked}
                  size="md"
                />
                {achievement.unlocked ? (
                  <span className="achievement-status">
                    <Check size={12} strokeWidth={2.8} aria-hidden="true" />
                    Unlocked
                  </span>
                ) : (
                  <span className="achievement-status achievement-status--locked">
                    <Lock size={11} aria-hidden="true" />
                    Locked
                  </span>
                )}
              </div>
              <h3 className="achievement-title">{achievement.title}</h3>
              <p className="achievement-description">{achievement.description}</p>
              <div className="achievement-progress">
                <div
                  className="progress-bar progress-bar--thin"
                  role="progressbar"
                  aria-label={`${achievement.title} progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={achievement.percent}
                >
                  <span
                    className={`progress-bar-fill ${
                      achievement.unlocked ? 'progress-bar-fill--gold' : ''
                    }`}
                    style={{ width: `${achievement.percent}%` }}
                  />
                </div>
                <div className="achievement-progress-meta">
                  <span>
                    {achievement.cappedProgress} of {achievement.target}
                  </span>
                  <span>
                    {achievement.unlockedAt
                      ? `Unlocked ${formatShortDate(toDateKey(new Date(achievement.unlockedAt)))}`
                      : `${achievement.percent}%`}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
