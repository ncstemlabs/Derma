import { getActiveRoutines } from './catalog';
import {
  addDays,
  getTodayKey,
  getWeekdayNumber,
  getWeekKeys,
  isValidDateKey,
  startOfWeek,
} from './dates';
import type {
  DermaState,
  Preferences,
  Product,
  RoutineSlot,
} from './types';

export const STEP_XP = 5;
export const ROUTINE_BONUS_XP = 25;
export const STARTING_STREAK_FREEZES = 2;
export const MAX_STREAK_FREEZES = 3;
export const FREEZE_EARN_INTERVAL = 7;

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100] as const;

export interface LevelDef {
  level: number;
  name: string;
  minXp: number;
  blurb: string;
}

export const LEVELS: LevelDef[] = [
  {
    level: 1,
    name: 'Beginner',
    minXp: 0,
    blurb: 'Every ritual starts with a single step.',
  },
  {
    level: 2,
    name: 'Routine Rookie',
    minXp: 150,
    blurb: 'You are building something steady.',
  },
  {
    level: 3,
    name: 'Consistency Builder',
    minXp: 400,
    blurb: 'Showing up is becoming second nature.',
  },
  {
    level: 4,
    name: 'Skin Scholar',
    minXp: 750,
    blurb: 'You know your ritual by heart.',
  },
  {
    level: 5,
    name: 'Ritual Master',
    minXp: 1200,
    blurb: 'Your routine is part of who you are.',
  },
  {
    level: 6,
    name: 'Glow Curator',
    minXp: 1800,
    blurb: 'Thoughtful, steady, and unmistakably yours.',
  },
  {
    level: 7,
    name: 'Derma Luminary',
    minXp: 2600,
    blurb: 'A rare level of care and consistency.',
  },
  {
    level: 8,
    name: 'Timeless Icon',
    minXp: 3600,
    blurb: 'You have made consistency a way of life.',
  },
];

export interface LevelInfo {
  level: number;
  name: string;
  blurb: string;
  minXp: number;
  nextLevel: LevelDef | null;
  xpIntoLevel: number;
  xpForLevel: number;
  progressPercent: number;
  xpToNext: number;
  totalXp: number;
}

export function getLevelInfo(totalXp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp || 0));
  let index = 0;
  for (let i = 0; i < LEVELS.length; i += 1) {
    if (safeXp >= LEVELS[i].minXp) index = i;
  }
  const current = LEVELS[index];
  const nextLevel = LEVELS[index + 1] ?? null;
  const xpIntoLevel = safeXp - current.minXp;
  const xpForLevel = nextLevel ? nextLevel.minXp - current.minXp : 0;
  // Floor so the bar never reads 100% while XP is still needed for the next level.
  const progressPercent = nextLevel
    ? Math.min(100, Math.floor((xpIntoLevel / xpForLevel) * 100))
    : 100;
  return {
    level: current.level,
    name: current.name,
    blurb: current.blurb,
    minXp: current.minXp,
    nextLevel,
    xpIntoLevel,
    xpForLevel,
    progressPercent,
    xpToNext: nextLevel ? Math.max(0, nextLevel.minXp - safeXp) : 0,
    totalXp: safeXp,
  };
}

export function getGoalDays(preferences: Preferences): number {
  if (preferences.goalType === 'daily') return 7;
  return Math.min(7, Math.max(1, Math.round(preferences.goalDaysPerWeek || 5)));
}

export function getGoalLabel(preferences: Preferences): string {
  if (preferences.goalType === 'daily') return 'Every day';
  const days = getGoalDays(preferences);
  return `${days} ${days === 1 ? 'day' : 'days'} a week`;
}

export function getTotalXp(state: DermaState): number {
  return state.xpEvents.reduce((sum, event) => sum + Math.max(0, event.amount), 0);
}

export function getXpForDay(state: DermaState, dateKey: string): number {
  return state.xpEvents
    .filter((event) => event.dateKey === dateKey)
    .reduce((sum, event) => sum + Math.max(0, event.amount), 0);
}

/** True when a product is assigned to this routine and scheduled for this date. */
export function isProductScheduledOn(
  product: Product,
  slot: RoutineSlot,
  dateKey: string,
): boolean {
  if (!product.routines.includes(slot)) return false;
  const days = product.schedule?.[slot];
  if (!days || days.length === 0 || days.length >= 7) return true;
  return days.includes(getWeekdayNumber(dateKey));
}

/**
 * Products in the order they should appear in a routine. The saved order is
 * authoritative, and any assigned product missing from it is appended so a
 * product can never disappear from a routine. Pass a dateKey to include only
 * products scheduled for that weekday; omit it for the full routine order.
 */
export function getRoutineProductIds(
  state: DermaState,
  slot: RoutineSlot,
  dateKey?: string,
): string[] {
  const byId = new Map(state.products.map((product) => [product.id, product]));
  const seen = new Set<string>();
  const ids: string[] = [];
  const matches = (product: Product | undefined): product is Product =>
    Boolean(
      product &&
        product.routines.includes(slot) &&
        (!dateKey || isProductScheduledOn(product, slot, dateKey)),
    );
  for (const id of state.routineOrder[slot] ?? []) {
    const product = byId.get(id);
    if (matches(product) && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  for (const product of state.products) {
    if (matches(product) && !seen.has(product.id)) {
      seen.add(product.id);
      ids.push(product.id);
    }
  }
  return ids;
}

export function getRoutineProducts(
  state: DermaState,
  slot: RoutineSlot,
  dateKey?: string,
): Product[] {
  const byId = new Map(state.products.map((product) => [product.id, product]));
  return getRoutineProductIds(state, slot, dateKey)
    .map((id) => byId.get(id))
    .filter((product): product is Product => Boolean(product));
}

/**
 * Returns a predicate for days that ask for a routine. Saved history wins for
 * past dates, so editing a schedule or removing a product never changes
 * freeze usage that was already decided. Unrecorded dates use the current
 * setup; without scheduled steps there is nothing to miss, so they are rest
 * days. Rest days never break a streak or count against the weekly goal.
 */
export function getRequiredDayChecker(state: DermaState): (dateKey: string) => boolean {
  const recorded = state.dayRequirements ?? {};
  const activeRoutines = getActiveRoutines(state.preferences.routineScope);
  const hasSetup = activeRoutines.some((slot) => getRoutineProducts(state, slot).length > 0);
  return (dateKey: string) => {
    const saved = recorded[dateKey];
    if (typeof saved === 'boolean') return saved;
    if (!hasSetup) return false;
    return activeRoutines.some((slot) => getRoutineProducts(state, slot, dateKey).length > 0);
  };
}

export interface RoutineTodayInfo {
  slot: RoutineSlot;
  products: Product[];
  total: number;
  completedSteps: number;
  percent: number;
  complete: boolean;
  checked: string[];
  /** True when this routine has products assigned on at least one weekday. */
  hasAssigned: boolean;
  /** True when products exist for this routine but none are scheduled today. */
  isRestDay: boolean;
}

export function getRoutineTodayInfo(
  state: DermaState,
  slot: RoutineSlot,
  dateKey: string,
): RoutineTodayInfo {
  const products = getRoutineProducts(state, slot, dateKey);
  const hasAssigned = getRoutineProducts(state, slot).length > 0;
  const log = state.days[dateKey]?.[slot];
  const checked = log?.checked ?? [];
  const completedSteps = products.filter((product) => checked.includes(product.id)).length;
  const total = products.length;
  const complete = total > 0 && completedSteps === total;
  return {
    slot,
    products,
    total,
    completedSteps,
    // Never show 100% until every step is actually done.
    percent:
      total === 0 ? 0 : complete ? 100 : Math.min(99, Math.round((completedSteps / total) * 100)),
    complete,
    checked,
    hasAssigned,
    isRestDay: hasAssigned && total === 0,
  };
}

export function getActiveDayKeys(state: DermaState): string[] {
  const activeRoutines = getActiveRoutines(state.preferences.routineScope);
  return Object.keys(state.days)
    .filter((key) => {
      if (!isValidDateKey(key)) return false;
      const day = state.days[key];
      return activeRoutines.some((slot) => Boolean(day?.[slot]?.completed));
    })
    .sort();
}

export interface StreakInfo {
  current: number;
  longest: number;
}

export interface StreakFreezeStatus extends StreakInfo {
  /** Freezes available right now. */
  bank: number;
  maxBank: number;
  /** Extra freezes earned from 7-day streak blocks (not counting the starting two). */
  earned: number;
  /** Freezes used automatically on missed scheduled days. */
  used: number;
  /** Missed scheduled days that were covered by a freeze, oldest first. */
  usedDates: string[];
  /** Days where a 7-day streak block earned an extra freeze. */
  earnedDates: string[];
  bankFull: boolean;
  /** Streak length (active days) at which the next freeze can be earned. */
  nextFreezeAtStreak: number;
  /** Active streak days still needed for the next freeze. */
  daysToNextFreeze: number;
}

function emptyFreezeStatus(): StreakFreezeStatus {
  return {
    current: 0,
    longest: 0,
    bank: STARTING_STREAK_FREEZES,
    maxBank: MAX_STREAK_FREEZES,
    earned: 0,
    used: 0,
    usedDates: [],
    earnedDates: [],
    bankFull: false,
    nextFreezeAtStreak: FREEZE_EARN_INTERVAL,
    daysToNextFreeze: FREEZE_EARN_INTERVAL,
  };
}

/**
 * Simulates the streak one calendar day at a time so freezes and milestones
 * stay in step with the completion history.
 *
 * - An active day (any completed routine) grows the streak by one.
 * - A missed scheduled day uses one freeze automatically. If no freeze is
 *   left, the current streak resets to zero.
 * - Rest days (no scheduled steps) are skipped and never use a freeze.
 * - Today is never counted as missed before the day is over.
 * - Reaching a 7-day block with room in the bank earns one extra freeze.
 */
export function computeStreakStatus(
  activeDayKeys: string[],
  todayKey: string,
  isRequiredDay: (dateKey: string) => boolean = () => true,
): StreakFreezeStatus {
  const activeDays = Array.from(
    new Set(activeDayKeys.filter((key) => isValidDateKey(key) && key <= todayKey)),
  ).sort();
  if (activeDays.length === 0) return emptyFreezeStatus();

  const activeSet = new Set(activeDays);
  let bank = STARTING_STREAK_FREEZES;
  let earned = 0;
  let used = 0;
  const usedDates: string[] = [];
  const earnedDates: string[] = [];
  let current = 0;
  let longest = 0;

  let cursor = activeDays[0];
  while (cursor <= todayKey) {
    if (activeSet.has(cursor)) {
      current += 1;
      if (current > longest) longest = current;
      if (current % FREEZE_EARN_INTERVAL === 0 && bank < MAX_STREAK_FREEZES) {
        bank += 1;
        earned += 1;
        earnedDates.push(cursor);
      }
    } else if (cursor !== todayKey && isRequiredDay(cursor)) {
      if (bank > 0) {
        bank -= 1;
        used += 1;
        usedDates.push(cursor);
      } else {
        current = 0;
      }
    }
    cursor = addDays(cursor, 1);
  }

  const nextFreezeAtStreak = (Math.floor(current / FREEZE_EARN_INTERVAL) + 1) * FREEZE_EARN_INTERVAL;
  return {
    current,
    longest,
    bank,
    maxBank: MAX_STREAK_FREEZES,
    earned,
    used,
    usedDates,
    earnedDates,
    bankFull: bank >= MAX_STREAK_FREEZES,
    nextFreezeAtStreak,
    daysToNextFreeze: nextFreezeAtStreak - current,
  };
}

export function computeStreaks(
  activeDayKeys: string[],
  todayKey: string,
  isRequiredDay: (dateKey: string) => boolean = () => true,
): StreakInfo {
  const status = computeStreakStatus(activeDayKeys, todayKey, isRequiredDay);
  return { current: status.current, longest: status.longest };
}

export function countCompletedRoutines(state: DermaState): number {
  let count = 0;
  for (const day of Object.values(state.days)) {
    if (day?.am?.completed) count += 1;
    if (day?.pm?.completed) count += 1;
  }
  return count;
}

export function countStepEvents(state: DermaState): number {
  return state.xpEvents.filter((event) => event.kind === 'step').length;
}

export function countBothCompleteDays(state: DermaState): number {
  return Object.values(state.days).filter(
    (day) => Boolean(day?.am?.completed) && Boolean(day?.pm?.completed),
  ).length;
}

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  xp: number;
  current: number;
  target: number;
  done: boolean;
  claimed: boolean;
}

/**
 * Daily quests adapt to the routines scheduled for today. Rest days offer a
 * single gentle Rest day quest, and no quest ever asks the user to buy, add,
 * or use more products.
 */
export function buildDailyQuests(state: DermaState, dateKey: string): DailyQuest[] {
  const activeRoutines = getActiveRoutines(state.preferences.routineScope);
  const infos = new Map<RoutineSlot, RoutineTodayInfo>();
  for (const slot of activeRoutines) {
    infos.set(slot, getRoutineTodayInfo(state, slot, dateKey));
  }
  const claims = state.days[dateKey]?.questClaims ?? {};
  const scheduledSlots = activeRoutines.filter((slot) => (infos.get(slot)?.total ?? 0) > 0);
  const allInfos = Array.from(infos.values());
  const totalSteps = allInfos.reduce((sum, info) => sum + info.total, 0);
  const doneSteps = allInfos.reduce((sum, info) => sum + info.completedSteps, 0);
  const anyStep = doneSteps > 0;
  const completedRoutines = allInfos.filter((info) => info.complete).length;

  const quests: DailyQuest[] = [];

  if (scheduledSlots.length === 0) {
    quests.push({
      id: 'rest-day',
      title: 'Rest day',
      description: 'No steps are scheduled today. Rest is part of the routine.',
      xp: 10,
      current: 1,
      target: 1,
      done: true,
      claimed: Boolean(claims['rest-day']),
    });
    return quests;
  }

  const addRoutineQuest = (slot: RoutineSlot) => {
    const info = infos.get(slot);
    if (!info) return;
    const questId = slot === 'am' ? 'morning-ritual' : 'evening-ritual';
    quests.push({
      id: questId,
      title: slot === 'am' ? 'Morning ritual' : 'Evening ritual',
      description:
        slot === 'am'
          ? 'Complete every step in your morning routine.'
          : 'Complete every step in your evening routine.',
      xp: 30,
      current: info.completedSteps,
      target: Math.max(info.total, 1),
      done: info.total > 0 && info.complete,
      claimed: Boolean(claims[questId]),
    });
  };

  const addShowUpQuest = () => {
    quests.push({
      id: 'show-up',
      title: 'Show up',
      description: 'Check off at least one step today.',
      xp: 10,
      current: anyStep ? 1 : 0,
      target: 1,
      done: anyStep,
      claimed: Boolean(claims['show-up']),
    });
  };

  const addHalfwayQuest = () => {
    const halfTarget = Math.max(1, Math.ceil(totalSteps / 2));
    quests.push({
      id: 'halfway',
      title: 'Halfway there',
      description: "Check off at least half of today's steps.",
      xp: 15,
      current: Math.min(doneSteps, halfTarget),
      target: halfTarget,
      done: totalSteps > 0 && doneSteps >= halfTarget,
      claimed: Boolean(claims['halfway']),
    });
  };

  if (state.preferences.routineScope === 'both' && scheduledSlots.length === 2) {
    addRoutineQuest('am');
    addRoutineQuest('pm');
    addShowUpQuest();
    quests.push({
      id: 'full-day',
      title: 'Full day',
      description: 'Complete both your morning and evening routines.',
      xp: 45,
      current: completedRoutines,
      target: 2,
      done: completedRoutines >= 2,
      claimed: Boolean(claims['full-day']),
    });
  } else {
    addRoutineQuest(scheduledSlots[0]);
    addShowUpQuest();
    addHalfwayQuest();
  }

  return quests;
}

export type AchievementIconKey =
  | 'sparkles'
  | 'flame'
  | 'calendar'
  | 'trophy'
  | 'layers'
  | 'sunmoon'
  | 'wind'
  | 'moon'
  | 'book'
  | 'medal'
  | 'crown';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: AchievementIconKey;
  target: number;
  order: number;
  unit: string;
}

export interface AchievementView extends AchievementDef {
  progress: number;
  cappedProgress: number;
  percent: number;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface AchievementContext {
  totalRoutines: number;
  totalStepsCompleted: number;
  longestStreak: number;
  bothCompleteDays: number;
  journalCount: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-routine',
    title: 'First Routine',
    description: 'Complete your first full routine — morning or evening.',
    icon: 'sparkles',
    target: 1,
    order: 1,
    unit: 'routine',
  },
  {
    id: 'streak-3',
    title: '3-Day Consistency',
    description: 'Reach a 3-day streak. Streak freezes can cover a missed day.',
    icon: 'flame',
    target: 3,
    order: 2,
    unit: 'days',
  },
  {
    id: 'week-one',
    title: 'Week One',
    description: 'Reach a 7-day streak.',
    icon: 'calendar',
    target: 7,
    order: 3,
    unit: 'days',
  },
  {
    id: 'routine-master',
    title: 'Routine Master',
    description: 'Complete 25 full routines.',
    icon: 'trophy',
    target: 25,
    order: 4,
    unit: 'routines',
  },
  {
    id: 'steps-100',
    title: '100 Steps Completed',
    description: 'Check off 100 routine steps.',
    icon: 'layers',
    target: 100,
    order: 5,
    unit: 'steps',
  },
  {
    id: 'fortnight',
    title: 'Fortnight Flow',
    description: 'Reach a 14-day streak.',
    icon: 'wind',
    target: 14,
    order: 6,
    unit: 'days',
  },
  {
    id: 'month-30',
    title: '30-Day Milestone',
    description: 'Reach a 30-day streak.',
    icon: 'moon',
    target: 30,
    order: 7,
    unit: 'days',
  },
  {
    id: 'balanced-day',
    title: 'Full Circle',
    description: 'Complete both your morning and evening routines on the same day.',
    icon: 'sunmoon',
    target: 1,
    order: 8,
    unit: 'day',
  },
  {
    id: 'reflective',
    title: 'Reflective',
    description: 'Write 3 journal entries about your routine.',
    icon: 'book',
    target: 3,
    order: 9,
    unit: 'entries',
  },
  {
    id: 'sixty-days',
    title: 'Sixty & Steady',
    description: 'Reach a 60-day streak.',
    icon: 'medal',
    target: 60,
    order: 10,
    unit: 'days',
  },
  {
    id: 'hundred-days',
    title: 'Hundred Days',
    description: 'Reach a 100-day streak.',
    icon: 'crown',
    target: 100,
    order: 11,
    unit: 'days',
  },
];

export function achievementProgressValue(
  def: AchievementDef,
  context: AchievementContext,
): number {
  switch (def.id) {
    case 'first-routine':
    case 'routine-master':
      return context.totalRoutines;
    case 'steps-100':
      return context.totalStepsCompleted;
    case 'streak-3':
    case 'week-one':
    case 'fortnight':
    case 'month-30':
    case 'sixty-days':
    case 'hundred-days':
      return context.longestStreak;
    case 'balanced-day':
      return context.bothCompleteDays;
    case 'reflective':
      return context.journalCount;
    default:
      return 0;
  }
}

export function getAchievementViews(
  state: DermaState,
  todayKey: string = getTodayKey(),
  streakInfo?: StreakInfo,
): AchievementView[] {
  const streaks =
    streakInfo ?? computeStreaks(getActiveDayKeys(state), todayKey, getRequiredDayChecker(state));
  const context: AchievementContext = {
    totalRoutines: countCompletedRoutines(state),
    totalStepsCompleted: countStepEvents(state),
    longestStreak: streaks.longest,
    bothCompleteDays: countBothCompleteDays(state),
    journalCount: state.journal.length,
  };
  return ACHIEVEMENTS.slice()
    .sort((a, b) => a.order - b.order)
    .map((def) => {
      const progress = Math.max(0, achievementProgressValue(def, context));
      const cappedProgress = Math.min(progress, def.target);
      const unlockedAt = state.achievements[def.id];
      return {
        ...def,
        progress,
        cappedProgress,
        percent: Math.min(100, Math.round((cappedProgress / def.target) * 100)),
        unlocked: Boolean(unlockedAt) || progress >= def.target,
        unlockedAt,
      };
    });
}

export interface WeekDayStat {
  key: string;
  isToday: boolean;
  isFuture: boolean;
  routinesDone: number;
  routineCount: number;
  routinePercent: number;
  activeDay: boolean;
  /** Scheduled rest day: no routine has steps on this weekday. */
  isRestDay: boolean;
}

export interface WeekSummary {
  startKey: string;
  keys: string[];
  days: WeekDayStat[];
  activeDaysCount: number;
  goalDays: number;
  goalPercent: number;
  goalMet: boolean;
  routinesDone: number;
  routinesPossible: number;
  routinePercent: number;
}

export interface TodaySummary {
  activeCount: number;
  completedRoutines: number;
  totalSteps: number;
  completedSteps: number;
  stepPercent: number;
  routinePercent: number;
  routines: RoutineTodayInfo[];
}

export interface DerivedStats {
  todayKey: string;
  activeRoutines: RoutineSlot[];
  routineProducts: Record<RoutineSlot, Product[]>;
  today: TodaySummary;
  week: WeekSummary;
  level: LevelInfo;
  totalXp: number;
  totalRoutines: number;
  totalStepsCompleted: number;
  currentStreak: number;
  longestStreak: number;
  streakStatus: StreakFreezeStatus;
  activeDayKeys: string[];
  quests: DailyQuest[];
  achievements: AchievementView[];
  nextAchievement: AchievementView | null;
}

export function getWeekSummary(state: DermaState, todayKey: string): WeekSummary {
  const activeRoutines = getActiveRoutines(state.preferences.routineScope);
  const keys = getWeekKeys(todayKey);
  const goalDaysSetting = getGoalDays(state.preferences);
  const hasSetup = activeRoutines.some((slot) => getRoutineProducts(state, slot).length > 0);
  const days: WeekDayStat[] = keys.map((key) => {
    const day = state.days[key];
    let routinesDone = 0;
    for (const slot of activeRoutines) {
      // Completion history uses the saved record, so editing products later
      // never rewrites a day that was already finished.
      if (day?.[slot]?.completed) routinesDone += 1;
    }
    // A routine with no steps scheduled today is a rest routine, not a miss.
    const routineCount = hasSetup
      ? activeRoutines.filter((slot) => getRoutineProducts(state, slot, key).length > 0).length
      : activeRoutines.length;
    const isRestDay = hasSetup && routineCount === 0;
    return {
      key,
      isToday: key === todayKey,
      isFuture: key > todayKey,
      routinesDone,
      routineCount,
      routinePercent:
        routineCount > 0 ? Math.min(100, Math.round((routinesDone / routineCount) * 100)) : 0,
      activeDay: routinesDone > 0,
      isRestDay,
    };
  });
  const activeDaysCount = days.filter((day) => day.activeDay).length;
  const routinesDone = days.reduce((sum, day) => sum + day.routinesDone, 0);
  const routinesPossible = days
    .filter((day) => day.key <= todayKey)
    .reduce((sum, day) => sum + day.routineCount, 0);
  // Rest days lower the number of days the weekly goal can ask for.
  const scheduledDaysInWeek = days.filter((day) => day.routineCount > 0).length;
  const goalDays = hasSetup
    ? Math.min(goalDaysSetting, Math.max(1, scheduledDaysInWeek))
    : goalDaysSetting;
  const goalPercent = Math.min(100, Math.round((activeDaysCount / Math.max(1, goalDays)) * 100));
  return {
    startKey: startOfWeek(todayKey),
    keys,
    days,
    activeDaysCount,
    goalDays,
    goalPercent,
    goalMet: activeDaysCount >= goalDays,
    routinesDone,
    routinesPossible,
    routinePercent:
      routinesPossible > 0 ? Math.min(100, Math.round((routinesDone / routinesPossible) * 100)) : 0,
  };
}

export function getRoutineCompletionForWeek(
  state: DermaState,
  weekStartKey: string,
  todayKey: string,
): { routinesDone: number; routinesPossible: number; percent: number } {
  const activeRoutines = getActiveRoutines(state.preferences.routineScope);
  const hasSetup = activeRoutines.some((slot) => getRoutineProducts(state, slot).length > 0);
  const keys = Array.from({ length: 7 }, (_, index) => addDays(weekStartKey, index));
  let routinesDone = 0;
  let routinesPossible = 0;
  for (const key of keys) {
    if (key > todayKey) break;
    const routineCount = hasSetup
      ? activeRoutines.filter((slot) => getRoutineProducts(state, slot, key).length > 0).length
      : activeRoutines.length;
    routinesPossible += routineCount;
    const day = state.days[key];
    for (const slot of activeRoutines) {
      // Use the saved completion record for history, not the current product list.
      if (day?.[slot]?.completed) routinesDone += 1;
    }
  }
  return {
    routinesDone,
    routinesPossible,
    percent:
      routinesPossible > 0
        ? Math.min(100, Math.round((routinesDone / routinesPossible) * 100))
        : 0,
  };
}

export function deriveStats(state: DermaState, todayKey: string): DerivedStats {
  const activeRoutines = getActiveRoutines(state.preferences.routineScope);
  const routineProducts: Record<RoutineSlot, Product[]> = {
    am: getRoutineProducts(state, 'am', todayKey),
    pm: getRoutineProducts(state, 'pm', todayKey),
  };
  const routines = activeRoutines.map((slot) =>
    getRoutineTodayInfo(state, slot, todayKey),
  );
  const totalSteps = routines.reduce((sum, info) => sum + info.total, 0);
  const completedSteps = routines.reduce((sum, info) => sum + info.completedSteps, 0);
  const completedRoutines = routines.filter((info) => info.complete).length;
  const routinesWithSteps = routines.filter((info) => info.total > 0).length;

  const today: TodaySummary = {
    activeCount: activeRoutines.length,
    completedRoutines,
    totalSteps,
    completedSteps,
    // Never show 100% until every step is actually done, even for large routines.
    stepPercent:
      totalSteps === 0
        ? 0
        : completedSteps >= totalSteps
          ? 100
          : Math.min(99, Math.round((completedSteps / totalSteps) * 100)),
    routinePercent:
      routinesWithSteps === 0
        ? 0
        : completedRoutines >= routinesWithSteps
          ? 100
          : Math.min(99, Math.round((completedRoutines / routinesWithSteps) * 100)),
    routines,
  };
  const week = getWeekSummary(state, todayKey);
  const totalXp = getTotalXp(state);
  const activeDayKeys = getActiveDayKeys(state);
  const streakStatus = computeStreakStatus(
    activeDayKeys,
    todayKey,
    getRequiredDayChecker(state),
  );
  const achievements = getAchievementViews(state, todayKey, streakStatus);
  return {
    todayKey,
    activeRoutines,
    routineProducts,
    today,
    week,
    level: getLevelInfo(totalXp),
    totalXp,
    totalRoutines: countCompletedRoutines(state),
    totalStepsCompleted: countStepEvents(state),
    currentStreak: streakStatus.current,
    longestStreak: streakStatus.longest,
    streakStatus,
    activeDayKeys,
    quests: buildDailyQuests(state, todayKey),
    achievements,
    nextAchievement: achievements.find((achievement) => !achievement.unlocked) ?? null,
  };
}

export function getStreakMilestoneState(longestStreak: number) {
  const next = STREAK_MILESTONES.find((milestone) => longestStreak < milestone) ?? null;
  return STREAK_MILESTONES.map((days) => ({
    days,
    earned: longestStreak >= days,
    isNext: days === next,
  }));
}
