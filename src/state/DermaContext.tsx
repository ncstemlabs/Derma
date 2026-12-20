import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useToast } from '../components/ui/Toast';
import { createId, getAllCategories, getActiveRoutines } from '../lib/catalog';
import { getTodayKey, isValidDateKey, isValidTimeString, normalizeWeekdays } from '../lib/dates';
import {
  STREAK_MILESTONES,
  buildDailyQuests,
  deriveStats,
  getRoutineProductIds,
  type DerivedStats,
} from '../lib/gamification';
import { clearPhotoDb } from '../lib/photos';
import { NOTIFY_STORAGE_KEY, clearSavedState, loadState, saveState } from '../lib/storage';
import type {
  CustomCategory,
  DermaState,
  JournalEntry,
  JournalInput,
  Preferences,
  Product,
  ProductInput,
  RoutineSchedule,
  RoutineSlot,
  ThemeMode,
} from '../lib/types';
import {
  dermaReducer,
  planStepToggle,
  type DermaAction,
  type PreferencePatch,
} from './reducer';

export interface ToggleResult {
  checked: boolean;
  routineCompleted: boolean;
  slot: RoutineSlot;
  productName: string;
  stepXp: number;
  bonusXp: number;
  xpGained: number;
  totalSteps: number;
  completedSteps: number;
}

export type Celebration =
  | {
      id: string;
      type: 'routine';
      slot: RoutineSlot;
      xpGained: number;
      stepXp: number;
      bonusXp: number;
      completedSteps: number;
      totalSteps: number;
    }
  | { id: string; type: 'level'; level: number; levelName: string; blurb: string }
  | { id: string; type: 'streak'; days: number };

interface DermaContextValue {
  state: DermaState;
  todayKey: string;
  stats: DerivedStats;
  celebrations: Celebration[];
  dismissCelebration: () => void;
  completeOnboarding: (name: string, preferences: Preferences) => void;
  updateProfile: (name: string) => void;
  setTheme: (theme: ThemeMode) => void;
  updatePreferences: (patch: PreferencePatch) => void;
  setBrowserNotifications: (enabled: boolean) => Promise<boolean>;
  addProduct: (input: ProductInput) => Product | null;
  updateProduct: (id: string, input: ProductInput) => boolean;
  deleteProduct: (id: string) => void;
  removeExamples: () => void;
  moveProduct: (slot: RoutineSlot, id: string, direction: -1 | 1) => void;
  reorderProduct: (slot: RoutineSlot, id: string, targetId: string) => void;
  toggleStep: (slot: RoutineSlot, productId: string) => ToggleResult;
  claimQuest: (questId: string) => { ok: boolean; xp: number; title: string };
  addJournalEntry: (input: JournalInput) => JournalEntry | null;
  updateJournalEntry: (id: string, input: JournalInput) => boolean;
  deleteJournalEntry: (id: string) => void;
  clearAllData: () => Promise<void>;
}

const DermaContext = createContext<DermaContextValue | null>(null);

function resolveCategory(
  state: DermaState,
  input: ProductInput,
): { categoryId: string; newCategory?: CustomCategory } | null {
  const newName = (input.newCategoryName ?? '').trim().slice(0, 40);
  if (newName) {
    const lower = newName.toLowerCase();
    const all = getAllCategories(state.customCategories);
    const existing = all.find((category) => category.name.toLowerCase() === lower);
    if (existing) return { categoryId: existing.id };
    const id = createId('cat');
    return { categoryId: id, newCategory: { id, name: newName } };
  }
  const allIds = new Set(getAllCategories(state.customCategories).map((category) => category.id));
  if (input.categoryId && allIds.has(input.categoryId)) {
    return { categoryId: input.categoryId };
  }
  return null;
}

function cleanOrderHints(
  hints: ProductInput['orderHints'] | undefined,
  routines: RoutineSlot[],
): Partial<Record<RoutineSlot, number>> | undefined {
  if (!hints) return undefined;
  const result: Partial<Record<RoutineSlot, number>> = {};
  for (const slot of routines) {
    const value = hints[slot];
    if (typeof value === 'number' && Number.isFinite(value)) {
      result[slot] = Math.max(0, Math.round(value));
    }
  }
  return result;
}

function normalizeProductInput(input: ProductInput): {
  name: string;
  brand: string;
  routines: RoutineSlot[];
  notes: string;
  schedule: RoutineSchedule;
} {
  const routines = Array.from(new Set(input.routines.filter((slot) => slot === 'am' || slot === 'pm')));
  const schedule: RoutineSchedule = {};
  for (const slot of routines) {
    schedule[slot] = normalizeWeekdays(input.schedule?.[slot]);
  }
  return {
    name: input.name.trim().slice(0, 80),
    brand: input.brand.trim().slice(0, 60),
    routines,
    notes: input.notes.trim().slice(0, 400),
    schedule,
  };
}

export function DermaProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(dermaReducer, undefined, loadState);
  const [todayKey, setTodayKey] = useState<string>(getTodayKey);
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const { pushToast } = useToast();

  const stateRef = useRef(state);
  const todayRef = useRef(todayKey);
  stateRef.current = state;
  todayRef.current = todayKey;

  const dispatchAction = useCallback((action: DermaAction) => dispatch(action), []);

  // Keep the local calendar day in sync, including across midnight and wakes.
  useEffect(() => {
    const refreshDay = () => {
      const next = getTodayKey();
      setTodayKey((current) => (current === next ? current : next));
    };
    const interval = window.setInterval(refreshDay, 30_000);
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, []);

  // Persist every state change to localStorage immediately.
  const saveFailureNotified = useRef(false);
  useEffect(() => {
    const saved = saveState(state);
    if (!saved && !saveFailureNotified.current) {
      saveFailureNotified.current = true;
      pushToast('Derma could not save to this browser. Storage may be full or blocked.', {
        tone: 'error',
      });
    }
  }, [state, pushToast]);

  // Apply the persisted theme to the document.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.preferences.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', state.preferences.theme === 'dark' ? '#0F1210' : '#F5F2EB');
    }
  }, [state.preferences.theme]);

  const stats = useMemo(() => deriveStats(state, todayKey), [state, todayKey]);

  // Unlock achievements when their conditions are met.
  useEffect(() => {
    if (!state.profile.onboardingComplete) return;
    const newlyUnlocked = stats.achievements.filter(
      (achievement) =>
        achievement.progress >= achievement.target && !state.achievements[achievement.id],
    );
    if (newlyUnlocked.length === 0) return;
    dispatchAction({
      type: 'UNLOCK_ACHIEVEMENTS',
      ids: newlyUnlocked.map((achievement) => achievement.id),
      now: new Date().toISOString(),
    });
    newlyUnlocked.forEach((achievement) => {
      pushToast(`Achievement unlocked · ${achievement.title}`, {
        tone: 'award',
        detail: 'See it in Progress',
      });
    });
  }, [stats.achievements, state.achievements, state.profile.onboardingComplete, dispatchAction, pushToast]);

  // Celebrate new levels once.
  useEffect(() => {
    if (!state.profile.onboardingComplete) return;
    if (stats.level.level > state.celebratedLevel) {
      dispatchAction({ type: 'MARK_LEVEL_CELEBRATED', level: stats.level.level });
      const level = stats.level.level;
      const definition = stats.level;
      setCelebrations((queue) => [
        ...queue,
        {
          id: createId('celebration'),
          type: 'level',
          level,
          levelName: definition.name,
          blurb: definition.blurb,
        },
      ]);
    }
  }, [stats.level, state.celebratedLevel, state.profile.onboardingComplete, dispatchAction]);

  // Celebrate streak milestones once.
  useEffect(() => {
    if (!state.profile.onboardingComplete) return;
    const current = stats.currentStreak;
    const isMilestone = (STREAK_MILESTONES as readonly number[]).includes(current);
    if (current > 0 && isMilestone && !state.celebratedMilestones.includes(current)) {
      dispatchAction({ type: 'MARK_STREAK_MILESTONE', milestone: current });
      setCelebrations((queue) => [
        ...queue,
        { id: createId('celebration'), type: 'streak', days: current },
      ]);
    }
  }, [
    stats.currentStreak,
    state.celebratedMilestones,
    state.profile.onboardingComplete,
    dispatchAction,
  ]);

  // Browser notifications while the app is open at a chosen reminder time.
  useEffect(() => {
    if (!state.profile.onboardingComplete) return;
    const prefs = state.preferences;
    if (!prefs.remindersEnabled || !prefs.browserNotifications) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const checkReminders = () => {
      const now = new Date();
      const currentKey = getTodayKey();
      if (currentKey !== todayRef.current) return;
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      let fired: Record<string, string> = {};
      try {
        const raw = window.localStorage.getItem(NOTIFY_STORAGE_KEY);
        if (raw) fired = JSON.parse(raw) as Record<string, string>;
      } catch {
        fired = {};
      }
      let changed = false;
      const active = getActiveRoutines(prefs.routineScope);
      for (const slot of active) {
        // Only nudge for routines that actually have steps scheduled today.
        if (getRoutineProductIds(state, slot, currentKey).length === 0) continue;
        if (state.days[currentKey]?.[slot]?.completed) continue;
        const time = prefs.reminderTimes[slot];
        if (!isValidTimeString(time)) continue;
        const [hours, minutes] = time.split(':').map(Number);
        const reminderMinutes = hours * 60 + minutes;
        const diff = nowMinutes - reminderMinutes;
        if (diff < 0 || diff >= 10) continue;
        if (fired[slot] === currentKey) continue;
        try {
          new Notification(slot === 'am' ? 'Morning ritual time' : 'Evening ritual time', {
            body:
              slot === 'am'
                ? 'A few quiet minutes for your morning ritual.'
                : 'Time to wind down with your evening ritual.',
            icon: '/favicon.svg',
            tag: `derma-${slot}-${currentKey}`,
          });
          fired[slot] = currentKey;
          changed = true;
        } catch {
          // The in-app nudge still works if the system notification fails.
        }
      }
      if (changed) {
        try {
          window.localStorage.setItem(NOTIFY_STORAGE_KEY, JSON.stringify(fired));
        } catch {
          // Ignore storage errors for notification bookkeeping.
        }
      }
    };

    checkReminders();
    const interval = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(interval);
  }, [state, todayKey]);

  const completeOnboarding = useCallback((name: string, preferences: Preferences) => {
    dispatchAction({
      type: 'COMPLETE_ONBOARDING',
      name,
      preferences,
      now: new Date().toISOString(),
    });
  }, [dispatchAction]);

  const updateProfile = useCallback(
    (name: string) => dispatchAction({ type: 'UPDATE_PROFILE', name }),
    [dispatchAction],
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => dispatchAction({ type: 'SET_THEME', theme }),
    [dispatchAction],
  );

  const updatePreferences = useCallback(
    (patch: PreferencePatch) =>
      dispatchAction({ type: 'UPDATE_PREFERENCES', patch, dateKey: todayRef.current }),
    [dispatchAction],
  );

  const setBrowserNotifications = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      if (!enabled) {
        dispatchAction({ type: 'UPDATE_PREFERENCES', patch: { browserNotifications: false } });
        return true;
      }
      if (typeof Notification === 'undefined') {
        pushToast('This browser does not support notifications.', { tone: 'info' });
        return false;
      }
      let permission: NotificationPermission = Notification.permission;
      if (permission === 'default') {
        try {
          permission = await Notification.requestPermission();
        } catch {
          permission = 'denied';
        }
      }
      if (permission !== 'granted') {
        pushToast(
          permission === 'denied'
            ? 'Notifications are blocked in your browser settings.'
            : 'Notification permission was not granted.',
          { tone: 'info' },
        );
        dispatchAction({ type: 'UPDATE_PREFERENCES', patch: { browserNotifications: false } });
        return false;
      }
      dispatchAction({ type: 'UPDATE_PREFERENCES', patch: { browserNotifications: true } });
      return true;
    },
    [dispatchAction, pushToast],
  );

  const addProduct = useCallback(
    (input: ProductInput): Product | null => {
      const current = stateRef.current;
      const clean = normalizeProductInput(input);
      if (!clean.name || clean.routines.length === 0) return null;
      const category = resolveCategory(current, input);
      if (!category) return null;
      const now = new Date().toISOString();
      const product: Product = {
        id: createId('product'),
        name: clean.name,
        brand: clean.brand,
        categoryId: category.categoryId,
        routines: clean.routines,
        notes: clean.notes,
        schedule: clean.schedule,
        createdAt: now,
        updatedAt: now,
      };
      dispatchAction({
        type: 'ADD_PRODUCT',
        product,
        newCategory: category.newCategory,
        orderHints: cleanOrderHints(input.orderHints, clean.routines),
        dateKey: todayRef.current,
        now,
      });
      return product;
    },
    [dispatchAction],
  );

  const updateProduct = useCallback(
    (id: string, input: ProductInput): boolean => {
      const current = stateRef.current;
      const existing = current.products.find((product) => product.id === id);
      if (!existing) return false;
      const clean = normalizeProductInput(input);
      if (!clean.name || clean.routines.length === 0) return false;
      const category = resolveCategory(current, input);
      if (!category) return false;
      const now = new Date().toISOString();
      const product: Product = {
        ...existing,
        name: clean.name,
        brand: clean.brand,
        categoryId: category.categoryId,
        routines: clean.routines,
        notes: clean.notes,
        schedule: clean.schedule,
        updatedAt: now,
      };
      dispatchAction({
        type: 'UPDATE_PRODUCT',
        product,
        newCategory: category.newCategory,
        orderHints: cleanOrderHints(input.orderHints, clean.routines),
        dateKey: todayRef.current,
        now,
      });
      return true;
    },
    [dispatchAction],
  );

  const deleteProduct = useCallback(
    (id: string) => {
      dispatchAction({
        type: 'DELETE_PRODUCT',
        id,
        dateKey: todayRef.current,
        now: new Date().toISOString(),
      });
    },
    [dispatchAction],
  );

  const removeExamples = useCallback(() => {
    dispatchAction({
      type: 'REMOVE_EXAMPLES',
      dateKey: todayRef.current,
      now: new Date().toISOString(),
    });
  }, [dispatchAction]);

  const moveProduct = useCallback(
    (slot: RoutineSlot, id: string, direction: -1 | 1) => {
      dispatchAction({ type: 'MOVE_PRODUCT', slot, id, direction });
    },
    [dispatchAction],
  );

  const reorderProduct = useCallback(
    (slot: RoutineSlot, id: string, targetId: string) => {
      dispatchAction({ type: 'REORDER_PRODUCT', slot, id, targetId });
    },
    [dispatchAction],
  );

  const toggleStep = useCallback(
    (slot: RoutineSlot, productId: string): ToggleResult => {
      const current = stateRef.current;
      const dateKey = todayRef.current;
      const now = new Date().toISOString();
      const plan = planStepToggle(current, slot, productId, dateKey, now);
      if (!plan.allowed) {
        return {
          checked: false,
          routineCompleted: false,
          slot,
          productName: plan.productName,
          stepXp: 0,
          bonusXp: 0,
          xpGained: 0,
          totalSteps: plan.totalSteps,
          completedSteps: plan.completedSteps,
        };
      }

      dispatchAction({ type: 'TOGGLE_STEP', slot, productId, dateKey, now });

      if (plan.routineCompleted) {
        setCelebrations((queue) => [
          ...queue,
          {
            id: createId('celebration'),
            type: 'routine',
            slot,
            xpGained: plan.routineXpTotal,
            stepXp: plan.stepXp,
            bonusXp: plan.bonusXp,
            completedSteps: plan.completedSteps,
            totalSteps: plan.totalSteps,
          },
        ]);
      }

      return {
        checked: plan.checked,
        routineCompleted: plan.routineCompleted,
        slot,
        productName: plan.productName,
        stepXp: plan.stepXp,
        bonusXp: plan.bonusXp,
        xpGained: plan.xpGained,
        totalSteps: plan.totalSteps,
        completedSteps: plan.completedSteps,
      };
    },
    [dispatchAction],
  );

  const claimQuest = useCallback(
    (questId: string): { ok: boolean; xp: number; title: string } => {
      const current = stateRef.current;
      const dateKey = todayRef.current;
      const quest = buildDailyQuests(current, dateKey).find((item) => item.id === questId);
      if (!quest || !quest.done || quest.claimed) return { ok: false, xp: 0, title: '' };
      dispatchAction({
        type: 'CLAIM_QUEST',
        questId,
        dateKey,
        now: new Date().toISOString(),
        amount: quest.xp,
        title: quest.title,
      });
      return { ok: true, xp: quest.xp, title: quest.title };
    },
    [dispatchAction],
  );

  const addJournalEntry = useCallback(
    (input: JournalInput): JournalEntry | null => {
      const date = input.date;
      const note = input.note.trim().slice(0, 3000);
      if (!isValidDateKey(date) || !note) return null;
      const now = new Date().toISOString();
      const entry: JournalEntry = {
        id: createId('entry'),
        date,
        title: input.title.trim().slice(0, 80),
        note,
        createdAt: now,
        updatedAt: now,
      };
      dispatchAction({ type: 'ADD_JOURNAL_ENTRY', entry });
      return entry;
    },
    [dispatchAction],
  );

  const updateJournalEntry = useCallback(
    (id: string, input: JournalInput): boolean => {
      const date = input.date;
      const note = input.note.trim().slice(0, 3000);
      if (!isValidDateKey(date) || !note) return false;
      dispatchAction({
        type: 'UPDATE_JOURNAL_ENTRY',
        id,
        date,
        title: input.title.trim().slice(0, 80),
        note,
        now: new Date().toISOString(),
      });
      return true;
    },
    [dispatchAction],
  );

  const deleteJournalEntry = useCallback(
    (id: string) => dispatchAction({ type: 'DELETE_JOURNAL_ENTRY', id }),
    [dispatchAction],
  );

  const clearAllData = useCallback(async () => {
    clearSavedState();
    try {
      await clearPhotoDb();
    } catch {
      // The app data still resets even if the photo store is unavailable.
    }
    setCelebrations([]);
    dispatchAction({ type: 'CLEAR_ALL_DATA', now: new Date().toISOString() });
  }, [dispatchAction]);

  const dismissCelebration = useCallback(() => {
    setCelebrations((queue) => queue.slice(1));
  }, []);

  const value: DermaContextValue = {
    state,
    todayKey,
    stats,
    celebrations,
    dismissCelebration,
    completeOnboarding,
    updateProfile,
    setTheme,
    updatePreferences,
    setBrowserNotifications,
    addProduct,
    updateProduct,
    deleteProduct,
    removeExamples,
    moveProduct,
    reorderProduct,
    toggleStep,
    claimQuest,
    addJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
    clearAllData,
  };

  return <DermaContext.Provider value={value}>{children}</DermaContext.Provider>;
}

export function useDerma(): DermaContextValue {
  const context = useContext(DermaContext);
  if (!context) throw new Error('useDerma must be used inside DermaProvider');
  return context;
}

