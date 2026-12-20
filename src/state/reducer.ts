import { addDays, isValidTimeString } from '../lib/dates';
import {
  ROUTINE_BONUS_XP,
  STEP_XP,
  getActiveDayKeys,
  getRequiredDayChecker,
  getRoutineProductIds,
  isProductScheduledOn,
} from '../lib/gamification';
import { createInitialState, getExampleRoutineSeed } from '../lib/storage';
import type {
  CustomCategory,
  DayLog,
  DermaState,
  JournalEntry,
  Preferences,
  Product,
  RoutineLog,
  RoutineSlot,
  ThemeMode,
  XpEvent,
} from '../lib/types';

export type PreferencePatch = Partial<
  Omit<Preferences, 'reminderTimes'>
> & {
  reminderTimes?: Partial<Record<RoutineSlot, string>>;
};

export type DermaAction =
  | { type: 'COMPLETE_ONBOARDING'; name: string; preferences: Preferences; now: string }
  | { type: 'UPDATE_PROFILE'; name: string }
  | { type: 'SET_THEME'; theme: ThemeMode }
  | { type: 'UPDATE_PREFERENCES'; patch: PreferencePatch; dateKey?: string }
  | {
      type: 'ADD_PRODUCT';
      product: Product;
      newCategory?: CustomCategory;
      orderHints?: Partial<Record<RoutineSlot, number>>;
      dateKey: string;
      now: string;
    }
  | {
      type: 'UPDATE_PRODUCT';
      product: Product;
      newCategory?: CustomCategory;
      orderHints?: Partial<Record<RoutineSlot, number>>;
      dateKey: string;
      now: string;
    }
  | { type: 'DELETE_PRODUCT'; id: string; dateKey: string; now: string }
  | { type: 'REMOVE_EXAMPLES'; dateKey: string; now: string }
  | { type: 'MOVE_PRODUCT'; slot: RoutineSlot; id: string; direction: -1 | 1 }
  | { type: 'REORDER_PRODUCT'; slot: RoutineSlot; id: string; targetId: string }
  | { type: 'TOGGLE_STEP'; slot: RoutineSlot; productId: string; dateKey: string; now: string }
  | {
      type: 'CLAIM_QUEST';
      questId: string;
      dateKey: string;
      now: string;
      amount: number;
      title: string;
    }
  | { type: 'ADD_JOURNAL_ENTRY'; entry: JournalEntry }
  | {
      type: 'UPDATE_JOURNAL_ENTRY';
      id: string;
      date: string;
      title: string;
      note: string;
      now: string;
    }
  | { type: 'DELETE_JOURNAL_ENTRY'; id: string }
  | { type: 'UNLOCK_ACHIEVEMENTS'; ids: string[]; now: string }
  | { type: 'MARK_LEVEL_CELEBRATED'; level: number }
  | { type: 'MARK_STREAK_MILESTONE'; milestone: number }
  | { type: 'CLEAR_ALL_DATA'; now: string };

const SLOTS: RoutineSlot[] = ['am', 'pm'];

export function xpStepId(dateKey: string, slot: RoutineSlot, productId: string): string {
  return `step:${dateKey}:${slot}:${productId}`;
}

export function xpBonusId(dateKey: string, slot: RoutineSlot): string {
  return `bonus:${dateKey}:${slot}`;
}

export function xpQuestId(dateKey: string, questId: string): string {
  return `quest:${dateKey}:${questId}`;
}

export function stepXpAmount(state: DermaState, dateKey: string, slot: RoutineSlot, productId: string): number {
  return state.xpEvents.some((event) => event.id === xpStepId(dateKey, slot, productId))
    ? 0
    : STEP_XP;
}

export function bonusXpAmount(state: DermaState, dateKey: string, slot: RoutineSlot): number {
  return state.xpEvents.some((event) => event.id === xpBonusId(dateKey, slot))
    ? 0
    : ROUTINE_BONUS_XP;
}

function slotWord(slot: RoutineSlot): string {
  return slot === 'am' ? 'Morning' : 'Evening';
}

function clampIndex(value: number, length: number): number {
  if (!Number.isFinite(value)) return length;
  return Math.min(Math.max(Math.round(value), 0), Math.max(length, 0));
}

/**
 * Keeps today's routine logs in step with the products that currently exist.
 * This handles edits such as deleting an unchecked step from a routine, or
 * adding a new step to a routine that was already complete. Bonus events use
 * fixed ids, so reconciliation can never award the same bonus twice.
 */
function reconcileRoutineLogs(state: DermaState, dateKey: string, now: string): DermaState {
  const day = state.days[dateKey];
  if (!day) return state;

  let nextDay: DayLog = { ...day };
  let dayChanged = false;
  let xpEvents = state.xpEvents;

  for (const slot of SLOTS) {
    const log = day[slot];
    if (!log) continue;
    // Only steps scheduled for today belong to today's log.
    const routineIds = getRoutineProductIds(state, slot, dateKey);
    const validIds = new Set(routineIds);
    const checked = Array.from(new Set(log.checked.filter((id) => validIds.has(id))));
    const allChecked = routineIds.length > 0 && routineIds.every((id) => checked.includes(id));

    let nextLog: RoutineLog = { ...log, checked };
    let logChanged = checked.length !== log.checked.length;

    if (allChecked) {
      if (!nextLog.completed) {
        nextLog.completed = true;
        nextLog.completedAt = now;
        logChanged = true;
      } else if (!nextLog.completedAt) {
        nextLog.completedAt = now;
        logChanged = true;
      }
      const bonusId = xpBonusId(dateKey, slot);
      if (!xpEvents.some((event) => event.id === bonusId)) {
        xpEvents = [
          ...xpEvents,
          {
            id: bonusId,
            kind: 'bonus',
            amount: ROUTINE_BONUS_XP,
            label: `${slotWord(slot)} routine bonus`,
            dateKey,
            routine: slot,
            createdAt: now,
          },
        ];
      }
    } else if (nextLog.completed) {
      nextLog = { checked, completed: false };
      logChanged = true;
    }

    if (logChanged) {
      nextDay = { ...nextDay, [slot]: nextLog };
      dayChanged = true;
    }
  }

  if (!dayChanged && xpEvents === state.xpEvents) return state;
  return {
    ...state,
    days: dayChanged ? { ...state.days, [dateKey]: nextDay } : state.days,
    xpEvents,
  };
}

/**
 * Saves whether each past day asked for a routine under the setup that was
 * active at the time. Run before any edit that can change schedules, products,
 * or routine scope. Missing dates keep using the current setup, so edits take
 * effect from today forward and never rewrite freeze history.
 */
function recordPastRequirements(state: DermaState, todayKey: string): Record<string, boolean> {
  const existing = state.dayRequirements ?? {};
  const activeDays = getActiveDayKeys(state);
  if (activeDays.length === 0) return existing;
  const start = activeDays.reduce((earliest, key) => (key < earliest ? key : earliest), activeDays[0]);
  if (start >= todayKey) return existing;
  const checker = getRequiredDayChecker(state);
  let next: Record<string, boolean> | null = null;
  let cursor = start;
  while (cursor < todayKey) {
    if (!(cursor in existing)) {
      if (!next) next = { ...existing };
      next[cursor] = checker(cursor);
    }
    cursor = addDays(cursor, 1);
  }
  return next ?? existing;
}

function orderForRoutines(
  state: DermaState,
  product: Product,
  orderHints?: Partial<Record<RoutineSlot, number>>,
  previousProduct?: Product,
): DermaState['routineOrder'] {
  const nextOrder: DermaState['routineOrder'] = {
    am: [...(state.routineOrder.am ?? [])],
    pm: [...(state.routineOrder.pm ?? [])],
  };

  for (const slot of SLOTS) {
    const base = getRoutineProductIds(state, slot).filter((id) => id !== product.id);
    if (!product.routines.includes(slot)) {
      nextOrder[slot] = base;
      continue;
    }
    const explicitHint = orderHints?.[slot];
    if (typeof explicitHint === 'number' && Number.isFinite(explicitHint)) {
      base.splice(clampIndex(explicitHint, base.length), 0, product.id);
    } else if (previousProduct?.routines.includes(slot)) {
      const oldIndex = state.routineOrder[slot].indexOf(product.id);
      const fallbackIndex = oldIndex >= 0 ? oldIndex : base.length;
      base.splice(clampIndex(fallbackIndex, base.length), 0, product.id);
    } else {
      base.push(product.id);
    }
    nextOrder[slot] = base;
  }

  return nextOrder;
}

function mergePreferences(current: Preferences, patch: PreferencePatch): Preferences {
  const next: Preferences = { ...current, reminderTimes: { ...current.reminderTimes } };
  if (patch.theme === 'light' || patch.theme === 'dark') next.theme = patch.theme;
  if (patch.routineScope === 'am' || patch.routineScope === 'pm' || patch.routineScope === 'both') {
    next.routineScope = patch.routineScope;
  }
  if (typeof patch.remindersEnabled === 'boolean') next.remindersEnabled = patch.remindersEnabled;
  if (typeof patch.browserNotifications === 'boolean') {
    next.browserNotifications = patch.browserNotifications;
  }
  if (patch.goalType === 'daily' || patch.goalType === 'weekly') next.goalType = patch.goalType;
  if (typeof patch.goalDaysPerWeek === 'number' && Number.isFinite(patch.goalDaysPerWeek)) {
    next.goalDaysPerWeek = Math.min(7, Math.max(1, Math.round(patch.goalDaysPerWeek)));
  }
  if (patch.reminderTimes) {
    if (isValidTimeString(patch.reminderTimes.am)) {
      next.reminderTimes.am = patch.reminderTimes.am;
    }
    if (isValidTimeString(patch.reminderTimes.pm)) {
      next.reminderTimes.pm = patch.reminderTimes.pm;
    }
  }
  return next;
}

export interface StepTogglePlan {
  allowed: boolean;
  productName: string;
  checked: boolean;
  routineCompleted: boolean;
  stepXp: number;
  bonusXp: number;
  /** XP added by this single checkoff. */
  xpGained: number;
  /** Full routine XP for today when this checkoff completes it for the first time. */
  routineXpTotal: number;
  completedSteps: number;
  totalSteps: number;
  nextLog: RoutineLog | null;
  nextXpEvents: XpEvent[];
}

/**
 * Single source of truth for checking or unchecking a routine step. The
 * reducer applies this plan, and the UI reads the same plan for feedback, so
 * the stored XP and the celebration can never drift apart.
 */
export function planStepToggle(
  state: DermaState,
  slot: RoutineSlot,
  productId: string,
  dateKey: string,
  now: string,
): StepTogglePlan {
  const product = state.products.find((item) => item.id === productId);
  const routineIds = getRoutineProductIds(state, slot, dateKey);
  const blocked: StepTogglePlan = {
    allowed: false,
    productName: product?.name ?? '',
    checked: false,
    routineCompleted: false,
    stepXp: 0,
    bonusXp: 0,
    xpGained: 0,
    routineXpTotal: 0,
    completedSteps: 0,
    totalSteps: routineIds.length,
    nextLog: null,
    nextXpEvents: state.xpEvents,
  };
  if (
    !product ||
    !product.routines.includes(slot) ||
    !routineIds.includes(productId) ||
    !isProductScheduledOn(product, slot, dateKey)
  ) {
    return blocked;
  }

  const log = state.days[dateKey]?.[slot];
  const alreadyChecked = log?.checked.includes(productId) ?? false;

  if (alreadyChecked) {
    // Undo removes the checkoff but never removes XP already earned.
    const nextLog: RoutineLog = {
      checked: (log?.checked ?? []).filter((id) => id !== productId),
      completed: false,
    };
    return {
      ...blocked,
      allowed: true,
      totalSteps: routineIds.length,
      completedSteps: routineIds.filter((id) => nextLog.checked.includes(id)).length,
      nextLog,
    };
  }

  let xpEvents = state.xpEvents;
  let stepXp = 0;
  let bonusXp = 0;
  const nextChecked = Array.from(new Set([...(log?.checked ?? []), productId]));
  const stepId = xpStepId(dateKey, slot, productId);
  if (!xpEvents.some((event) => event.id === stepId)) {
    stepXp = STEP_XP;
    xpEvents = [
      ...xpEvents,
      {
        id: stepId,
        kind: 'step',
        amount: STEP_XP,
        label: `${slotWord(slot)} step · ${product.name}`,
        dateKey,
        routine: slot,
        createdAt: now,
      },
    ];
  }

  const allDone = routineIds.length > 0 && routineIds.every((id) => nextChecked.includes(id));
  let nextLog: RoutineLog;
  let routineCompleted = false;
  let routineXpTotal = 0;

  if (allDone) {
    const bonusId = xpBonusId(dateKey, slot);
    if (!xpEvents.some((event) => event.id === bonusId)) {
      bonusXp = ROUTINE_BONUS_XP;
      xpEvents = [
        ...xpEvents,
        {
          id: bonusId,
          kind: 'bonus',
          amount: ROUTINE_BONUS_XP,
          label: `${slotWord(slot)} routine bonus`,
          dateKey,
          routine: slot,
          createdAt: now,
        },
      ];
    }
    routineCompleted = !(log?.completed ?? false);
    if (routineCompleted && bonusXp > 0) {
      // First-time completion: show every step checked today plus the bonus.
      const priorXp = state.xpEvents
        .filter(
          (event) =>
            event.dateKey === dateKey &&
            event.routine === slot &&
            (event.kind === 'step' || event.kind === 'bonus'),
        )
        .reduce((sum, event) => sum + event.amount, 0);
      routineXpTotal = priorXp + stepXp + bonusXp;
    }
    nextLog = { checked: nextChecked, completed: true, completedAt: now };
  } else {
    nextLog = { checked: nextChecked, completed: false };
  }

  return {
    allowed: true,
    productName: product.name,
    checked: true,
    routineCompleted,
    stepXp,
    bonusXp,
    xpGained: stepXp + bonusXp,
    routineXpTotal,
    completedSteps: routineIds.filter((id) => nextLog.checked.includes(id)).length,
    totalSteps: routineIds.length,
    nextLog,
    nextXpEvents: xpEvents,
  };
}

export function dermaReducer(state: DermaState, action: DermaAction): DermaState {
  switch (action.type) {
    case 'COMPLETE_ONBOARDING': {
      const exampleRoutine = getExampleRoutineSeed(
        state.products,
        state.examplesDismissed,
        action.now,
      );
      return {
        ...state,
        profile: {
          name: action.name.trim().slice(0, 30) || 'Friend',
          onboardingComplete: true,
          joinedAt: action.now,
        },
        preferences: mergePreferences(state.preferences, action.preferences),
        products: exampleRoutine ? exampleRoutine.products : state.products,
        routineOrder: exampleRoutine ? exampleRoutine.routineOrder : state.routineOrder,
        examplesDismissed: exampleRoutine ? false : state.examplesDismissed,
        celebratedLevel: 1,
      };
    }

    case 'UPDATE_PROFILE': {
      const name = action.name.trim().slice(0, 30);
      if (!name) return state;
      return { ...state, profile: { ...state.profile, name } };
    }

    case 'SET_THEME': {
      if (state.preferences.theme === action.theme) return state;
      return {
        ...state,
        preferences: { ...state.preferences, theme: action.theme },
      };
    }

    case 'UPDATE_PREFERENCES': {
      const scopeChanged =
        action.patch.routineScope !== undefined &&
        action.patch.routineScope !== state.preferences.routineScope;
      return {
        ...state,
        preferences: mergePreferences(state.preferences, action.patch),
        dayRequirements:
          scopeChanged && action.dateKey
            ? recordPastRequirements(state, action.dateKey)
            : state.dayRequirements,
      };
    }

    case 'ADD_PRODUCT': {
      const customCategories = action.newCategory
        ? state.customCategories.some((category) => category.id === action.newCategory?.id)
          ? state.customCategories
          : [...state.customCategories, action.newCategory]
        : state.customCategories;

      const withCategory: DermaState = { ...state, customCategories };
      const routineOrder = orderForRoutines(withCategory, action.product, action.orderHints);
      const nextState: DermaState = {
        ...withCategory,
        products: [...state.products, action.product],
        routineOrder,
        dayRequirements: recordPastRequirements(state, action.dateKey),
      };
      return reconcileRoutineLogs(nextState, action.dateKey, action.now);
    }

    case 'UPDATE_PRODUCT': {
      const existing = state.products.find((product) => product.id === action.product.id);
      if (!existing) return state;

      const customCategories = action.newCategory
        ? state.customCategories.some((category) => category.id === action.newCategory?.id)
          ? state.customCategories
          : [...state.customCategories, action.newCategory]
        : state.customCategories;

      const withCategory: DermaState = { ...state, customCategories };
      const routineOrder = orderForRoutines(
        withCategory,
        action.product,
        action.orderHints,
        existing,
      );
      // Editing an example product turns it into the user's own product.
      const updatedProduct: Product = { ...action.product };
      delete updatedProduct.isExample;
      const nextState: DermaState = {
        ...withCategory,
        products: state.products.map((product) =>
          product.id === action.product.id ? updatedProduct : product,
        ),
        routineOrder,
        dayRequirements: recordPastRequirements(state, action.dateKey),
      };
      return reconcileRoutineLogs(nextState, action.dateKey, action.now);
    }

    case 'DELETE_PRODUCT': {
      if (!state.products.some((product) => product.id === action.id)) return state;
      const nextState: DermaState = {
        ...state,
        products: state.products.filter((product) => product.id !== action.id),
        routineOrder: {
          am: (state.routineOrder.am ?? []).filter((id) => id !== action.id),
          pm: (state.routineOrder.pm ?? []).filter((id) => id !== action.id),
        },
        examplesDismissed: true,
        dayRequirements: recordPastRequirements(state, action.dateKey),
      };
      return reconcileRoutineLogs(nextState, action.dateKey, action.now);
    }

    case 'REMOVE_EXAMPLES': {
      const exampleIds = new Set(
        state.products.filter((product) => product.isExample).map((product) => product.id),
      );
      if (exampleIds.size === 0) return state;
      const nextState: DermaState = {
        ...state,
        products: state.products.filter((product) => !product.isExample),
        routineOrder: {
          am: (state.routineOrder.am ?? []).filter((id) => !exampleIds.has(id)),
          pm: (state.routineOrder.pm ?? []).filter((id) => !exampleIds.has(id)),
        },
        examplesDismissed: true,
        dayRequirements: recordPastRequirements(state, action.dateKey),
      };
      return reconcileRoutineLogs(nextState, action.dateKey, action.now);
    }

    case 'MOVE_PRODUCT': {
      const ids = getRoutineProductIds(state, action.slot);
      const index = ids.indexOf(action.id);
      if (index < 0) return state;
      const target = index + action.direction;
      if (target < 0 || target >= ids.length) return state;
      [ids[index], ids[target]] = [ids[target], ids[index]];
      return {
        ...state,
        routineOrder: { ...state.routineOrder, [action.slot]: ids },
      };
    }

    case 'REORDER_PRODUCT': {
      if (action.id === action.targetId) return state;
      const ids = getRoutineProductIds(state, action.slot);
      const from = ids.indexOf(action.id);
      const to = ids.indexOf(action.targetId);
      if (from < 0 || to < 0) return state;
      const [moved] = ids.splice(from, 1);
      ids.splice(to, 0, moved);
      return {
        ...state,
        routineOrder: { ...state.routineOrder, [action.slot]: ids },
      };
    }

    case 'TOGGLE_STEP': {
      const plan = planStepToggle(
        state,
        action.slot,
        action.productId,
        action.dateKey,
        action.now,
      );
      if (!plan.allowed || !plan.nextLog) return state;
      const day: DayLog = state.days[action.dateKey] ?? {};
      return {
        ...state,
        days: {
          ...state.days,
          [action.dateKey]: { ...day, [action.slot]: plan.nextLog },
        },
        xpEvents: plan.nextXpEvents,
      };
    }

    case 'CLAIM_QUEST': {
      const day: DayLog = state.days[action.dateKey] ?? {};
      if (day.questClaims?.[action.questId]) return state;
      const xpId = xpQuestId(action.dateKey, action.questId);
      if (state.xpEvents.some((event) => event.id === xpId)) return state;
      const safeAmount = Math.max(1, Math.round(action.amount));
      return {
        ...state,
        days: {
          ...state.days,
          [action.dateKey]: {
            ...day,
            questClaims: { ...(day.questClaims ?? {}), [action.questId]: true },
          },
        },
        xpEvents: [
          ...state.xpEvents,
          {
            id: xpId,
            kind: 'quest',
            amount: safeAmount,
            label: `Daily quest · ${action.title}`,
            dateKey: action.dateKey,
            createdAt: action.now,
          },
        ],
      };
    }

    case 'ADD_JOURNAL_ENTRY': {
      return { ...state, journal: [...state.journal, action.entry] };
    }

    case 'UPDATE_JOURNAL_ENTRY': {
      return {
        ...state,
        journal: state.journal.map((entry) =>
          entry.id === action.id
            ? {
                ...entry,
                date: action.date,
                title: action.title,
                note: action.note,
                updatedAt: action.now,
              }
            : entry,
        ),
      };
    }

    case 'DELETE_JOURNAL_ENTRY': {
      return { ...state, journal: state.journal.filter((entry) => entry.id !== action.id) };
    }

    case 'UNLOCK_ACHIEVEMENTS': {
      let changed = false;
      const achievements = { ...state.achievements };
      for (const id of action.ids) {
        if (!achievements[id]) {
          achievements[id] = action.now;
          changed = true;
        }
      }
      return changed ? { ...state, achievements } : state;
    }

    case 'MARK_LEVEL_CELEBRATED': {
      const level = Math.max(1, Math.round(action.level));
      if (level <= state.celebratedLevel) return state;
      return { ...state, celebratedLevel: level };
    }

    case 'MARK_STREAK_MILESTONE': {
      if (state.celebratedMilestones.includes(action.milestone)) return state;
      return {
        ...state,
        celebratedMilestones: [...state.celebratedMilestones, action.milestone],
      };
    }

    case 'CLEAR_ALL_DATA': {
      return createInitialState(action.now);
    }

    default:
      return state;
  }
}

