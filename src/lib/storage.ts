import { ALL_WEEKDAYS, isValidDateKey, isValidTimeString, normalizeWeekdays } from './dates';
import { STREAK_MILESTONES, getLevelInfo } from './gamification';
import type {
  CustomCategory,
  DayLog,
  DermaState,
  JournalEntry,
  Preferences,
  Product,
  RoutineLog,
  RoutineOrder,
  RoutineSchedule,
  RoutineSlot,
  XpEvent,
  XpKind,
} from './types';

export const STORAGE_KEY = 'derma.state.v1';
export const NOTIFY_STORAGE_KEY = 'derma.notified.v1';
export const NUDGE_DISMISS_KEY = 'derma.nudge-dismissed.v1';

export function createInitialState(now: string = new Date().toISOString()): DermaState {
  return {
    version: 1,
    profile: {
      name: '',
      onboardingComplete: false,
      joinedAt: now,
    },
    preferences: {
      theme: 'light',
      routineScope: 'both',
      remindersEnabled: true,
      reminderTimes: { am: '07:30', pm: '21:30' },
      browserNotifications: false,
      goalType: 'daily',
      goalDaysPerWeek: 5,
    },
    customCategories: [],
    products: [],
    routineOrder: { am: [], pm: [] },
    days: {},
    dayRequirements: {},
    xpEvents: [],
    journal: [],
    achievements: {},
    celebratedLevel: 1,
    celebratedMilestones: [],
    examplesDismissed: false,
  };
}

const EXAMPLE_PRODUCT_IDS = {
  am: ['example-bp-cleanser', 'example-moisturizer', 'example-spf-35'],
  pm: ['example-gentle-cleanser', 'example-adapalene'],
} as const;

/**
 * A clearly labeled starter routine for new accounts. Every product is
 * flagged so the shelf can show one clear notice and remove the set in one
 * click. It is a prompt to customize, not a product catalog.
 */
export function createExampleRoutine(now: string): {
  products: Product[];
  routineOrder: RoutineOrder;
} {
  const make = (
    id: string,
    name: string,
    categoryId: string,
    routines: RoutineSlot[],
    notes: string,
  ): Product => ({
    id,
    name,
    brand: '',
    categoryId,
    routines,
    notes,
    schedule: {
      ...(routines.includes('am') ? { am: [...ALL_WEEKDAYS] } : {}),
      ...(routines.includes('pm') ? { pm: [...ALL_WEEKDAYS] } : {}),
    },
    isExample: true,
    createdAt: now,
    updatedAt: now,
  });

  const products: Product[] = [
    make(
      'example-bp-cleanser',
      'Benzoyl Peroxide 4% Cleanser',
      'cleanser',
      ['am'],
      'Massage a small amount onto damp skin, then rinse well. Start slowly if your skin is new to benzoyl peroxide.',
    ),
    make(
      'example-spf-35',
      'SPF 35 Cream',
      'sunscreen',
      ['am'],
      'Apply generously as the last step of your morning routine. Reapply if you are outdoors for a long time.',
    ),
    make(
      'example-moisturizer',
      'Lightweight Non-Comedogenic Moisturizer',
      'moisturizer',
      ['am'],
      'A light layer after cleansing to keep skin comfortable. Non-comedogenic means it is made not to clog pores.',
    ),
    make(
      'example-gentle-cleanser',
      'Gentle Cleanser',
      'cleanser',
      ['pm'],
      'A mild evening cleanse to remove sunscreen and the day. Pat dry before the next step.',
    ),
    make(
      'example-adapalene',
      'Adapalene 0.5%',
      'treatment',
      ['pm'],
      'A pea-sized amount after cleansing. Example only: start slowly if you are new to retinoids, and follow the product label or your clinician’s guidance.',
    ),
  ];

  return {
    products,
    routineOrder: {
      am: [...EXAMPLE_PRODUCT_IDS.am],
      pm: [...EXAMPLE_PRODUCT_IDS.pm],
    },
  };
}

/** Single decision point for when an empty shelf gets the example routine. */
export function getExampleRoutineSeed(
  products: Product[],
  examplesDismissed: boolean,
  now: string,
): { products: Product[]; routineOrder: RoutineOrder } | null {
  if (products.length > 0 || examplesDismissed) return null;
  return createExampleRoutine(now);
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asIsoString(value: unknown, fallback: string): string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

function isSlot(value: unknown): value is RoutineSlot {
  return value === 'am' || value === 'pm';
}

function normalizeRoutineLog(raw: unknown): RoutineLog | undefined {
  if (!isRecord(raw)) return undefined;
  const checked = Array.isArray(raw.checked)
    ? Array.from(new Set(raw.checked.filter((item): item is string => typeof item === 'string')))
    : [];
  const completed = asBoolean(raw.completed, false);
  const completedAt =
    completed && typeof raw.completedAt === 'string' && !Number.isNaN(Date.parse(raw.completedAt))
      ? raw.completedAt
      : undefined;
  return { checked, completed, ...(completedAt ? { completedAt } : {}) };
}

function normalizePreferences(raw: unknown): Preferences {
  const base = createInitialState().preferences;
  if (!isRecord(raw)) return base;
  const reminderSource = isRecord(raw.reminderTimes) ? raw.reminderTimes : {};
  const goalDays = Number(raw.goalDaysPerWeek);
  return {
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    routineScope: raw.routineScope === 'am' || raw.routineScope === 'pm' ? raw.routineScope : 'both',
    remindersEnabled: asBoolean(raw.remindersEnabled, base.remindersEnabled),
    reminderTimes: {
      am: isValidTimeString(reminderSource.am) ? reminderSource.am : base.reminderTimes.am,
      pm: isValidTimeString(reminderSource.pm) ? reminderSource.pm : base.reminderTimes.pm,
    },
    browserNotifications: asBoolean(raw.browserNotifications, false),
    goalType: raw.goalType === 'weekly' ? 'weekly' : 'daily',
    goalDaysPerWeek:
      Number.isFinite(goalDays) && goalDays >= 1 && goalDays <= 7
        ? Math.round(goalDays)
        : base.goalDaysPerWeek,
  };
}

function normalizeCustomCategories(raw: unknown): CustomCategory[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: CustomCategory[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = asString(item.id).trim();
    const name = asString(item.name).trim();
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    result.push({ id, name: name.slice(0, 40) });
  }
  return result;
}

function normalizeSchedule(raw: unknown, routines: RoutineSlot[]): RoutineSchedule {
  const source = isRecord(raw) ? raw : {};
  const schedule: RoutineSchedule = {};
  for (const slot of routines) {
    schedule[slot] = normalizeWeekdays(source[slot]);
  }
  return schedule;
}

function normalizeProducts(raw: unknown, now: string): Product[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: Product[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = asString(item.id).trim();
    const name = asString(item.name).trim();
    if (!id || !name || seen.has(id)) continue;
    const routines = Array.isArray(item.routines)
      ? (Array.from(new Set(item.routines.filter(isSlot))) as RoutineSlot[])
      : [];
    if (routines.length === 0) continue;
    seen.add(id);
    result.push({
      id,
      name: name.slice(0, 80),
      brand: asString(item.brand).slice(0, 60),
      categoryId: asString(item.categoryId, 'other'),
      routines,
      notes: asString(item.notes).slice(0, 400),
      schedule: normalizeSchedule(item.schedule, routines),
      ...(item.isExample === true ? { isExample: true } : {}),
      createdAt: asIsoString(item.createdAt, now),
      updatedAt: asIsoString(item.updatedAt, now),
    });
  }
  return result;
}

function normalizeRoutineOrder(raw: unknown): RoutineOrder {
  const source = isRecord(raw) ? raw : {};
  const normalizeList = (value: unknown) =>
    Array.isArray(value)
      ? Array.from(new Set(value.filter((item): item is string => typeof item === 'string')))
      : [];
  return { am: normalizeList(source.am), pm: normalizeList(source.pm) };
}

function normalizeDays(raw: unknown): Record<string, DayLog> {
  if (!isRecord(raw)) return {};
  const days: Record<string, DayLog> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!isValidDateKey(key) || !isRecord(value)) continue;
    const am = normalizeRoutineLog(value.am);
    const pm = normalizeRoutineLog(value.pm);
    const claims: Record<string, true> = {};
    if (isRecord(value.questClaims)) {
      for (const [questId, claimed] of Object.entries(value.questClaims)) {
        if (claimed === true) claims[questId] = true;
      }
    }
    const day: DayLog = {};
    if (am) day.am = am;
    if (pm) day.pm = pm;
    if (Object.keys(claims).length > 0) day.questClaims = claims;
    if (day.am || day.pm || day.questClaims) days[key] = day;
  }
  return days;
}

function normalizeXpEvents(raw: unknown, now: string): XpEvent[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: XpEvent[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = asString(item.id).trim();
    const kind = item.kind;
    const amount = Number(item.amount);
    const dateKey = asString(item.dateKey);
    if (!id || seen.has(id)) continue;
    if (kind !== 'step' && kind !== 'bonus' && kind !== 'quest') continue;
    if (!Number.isFinite(amount) || amount <= 0) continue;
    if (!isValidDateKey(dateKey)) continue;
    seen.add(id);
    const routine = isSlot(item.routine) ? item.routine : undefined;
    result.push({
      id,
      kind: kind as XpKind,
      amount: Math.round(amount),
      label: asString(item.label, 'Ritual progress').slice(0, 120),
      dateKey,
      ...(routine ? { routine } : {}),
      createdAt: asIsoString(item.createdAt, now),
    });
  }
  return result;
}

function normalizeJournal(raw: unknown, now: string): JournalEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: JournalEntry[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = asString(item.id).trim();
    const date = asString(item.date);
    const note = asString(item.note);
    if (!id || seen.has(id) || !isValidDateKey(date) || !note.trim()) continue;
    seen.add(id);
    result.push({
      id,
      date,
      title: asString(item.title).slice(0, 80),
      note: note.slice(0, 3000),
      createdAt: asIsoString(item.createdAt, now),
      updatedAt: asIsoString(item.updatedAt, now),
    });
  }
  return result;
}

function normalizeAchievements(raw: unknown, now: string): Record<string, string> {
  if (!isRecord(raw)) return {};
  const result: Record<string, string> = {};
  for (const [id, value] of Object.entries(raw)) {
    if (typeof value !== 'string') continue;
    result[id] = asIsoString(value, now);
  }
  return result;
}

function normalizeDayRequirements(raw: unknown): Record<string, boolean> {
  if (!isRecord(raw)) return {};
  const result: Record<string, boolean> = {};
  for (const [dateKey, value] of Object.entries(raw)) {
    if (isValidDateKey(dateKey) && typeof value === 'boolean') result[dateKey] = value;
  }
  return result;
}

/** Normalizes any stored or imported-looking value into a valid DermaState. */
export function normalizeState(raw: unknown, now: string = new Date().toISOString()): DermaState {
  const base = createInitialState(now);
  if (!isRecord(raw)) return base;

  const profileRaw = isRecord(raw.profile) ? raw.profile : {};
  const profile = {
    name: asString(profileRaw.name).trim().slice(0, 30),
    onboardingComplete: asBoolean(profileRaw.onboardingComplete, false),
    joinedAt: asIsoString(profileRaw.joinedAt, now),
  };

  const customCategories = normalizeCustomCategories(raw.customCategories);
  const normalizedProducts = normalizeProducts(raw.products, now);
  const examplesDismissed = raw.examplesDismissed === true;
  // New or older empty shelves start with the removable example routine once.
  const exampleRoutine = profile.onboardingComplete
    ? getExampleRoutineSeed(normalizedProducts, examplesDismissed, now)
    : null;
  const products = exampleRoutine ? exampleRoutine.products : normalizedProducts;
  const rawOrder = raw.routineOrder as UnknownRecord | undefined;
  const normalizedOrder = normalizeRoutineOrder(rawOrder);
  const productIds = new Set(products.map((product) => product.id));
  const cleanOrder = (slot: RoutineSlot) =>
    normalizedOrder[slot].filter(
      (id, index, list) =>
        productIds.has(id) &&
        products.some((product) => product.id === id && product.routines.includes(slot)) &&
        list.indexOf(id) === index,
    );
  const routineOrder: RoutineOrder = exampleRoutine
    ? exampleRoutine.routineOrder
    : { am: cleanOrder('am'), pm: cleanOrder('pm') };

  const viewed: DermaState = {
    version: 1,
    profile,
    preferences: normalizePreferences(raw.preferences),
    customCategories,
    products,
    routineOrder,
    days: normalizeDays(raw.days),
    dayRequirements: normalizeDayRequirements(raw.dayRequirements),
    xpEvents: normalizeXpEvents(raw.xpEvents, now),
    journal: normalizeJournal(raw.journal, now),
    achievements: normalizeAchievements(raw.achievements, now),
    celebratedLevel: 1,
    celebratedMilestones: [],
    examplesDismissed,
  };

  const totalXp = viewed.xpEvents.reduce((sum, event) => sum + event.amount, 0);
  viewed.celebratedLevel = Math.max(
    1,
    Math.min(
      getLevelInfo(totalXp).level,
      Number.isFinite(Number(raw.celebratedLevel)) ? Math.floor(Number(raw.celebratedLevel)) : 1,
    ),
  );
  if (Array.isArray(raw.celebratedMilestones)) {
    viewed.celebratedMilestones = Array.from(
      new Set(
        raw.celebratedMilestones.filter(
          (value): value is number =>
            typeof value === 'number' && (STREAK_MILESTONES as readonly number[]).includes(value),
        ),
      ),
    );
  }
  return viewed;
}

export function loadState(): DermaState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createInitialState();
  }
}

export function saveState(state: DermaState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(NOTIFY_STORAGE_KEY);
    window.localStorage.removeItem(NUDGE_DISMISS_KEY);
  } catch {
    // Storage can be unavailable in privacy modes. The in-memory reset still runs.
  }
}
