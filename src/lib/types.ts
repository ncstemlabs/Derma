export type RoutineSlot = 'am' | 'pm';

/** ISO weekday number: 1 = Monday through 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type RoutineScope = 'am' | 'pm' | 'both';

export type ThemeMode = 'light' | 'dark';

export type GoalType = 'daily' | 'weekly';

export interface CustomCategory {
  id: string;
  name: string;
}

export interface ProductCategory {
  id: string;
  name: string;
  builtin: boolean;
}

export type RoutineSchedule = Partial<Record<RoutineSlot, Weekday[]>>;

export interface Product {
  id: string;
  name: string;
  brand: string;
  categoryId: string;
  routines: RoutineSlot[];
  notes: string;
  /** Days each routine uses this product. Missing or all 7 days means every day. */
  schedule?: RoutineSchedule;
  /** True for the removable example routine that new accounts start with. */
  isExample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoutineOrder {
  am: string[];
  pm: string[];
}

export interface ProductInput {
  name: string;
  brand: string;
  categoryId: string | null;
  newCategoryName?: string;
  routines: RoutineSlot[];
  notes: string;
  schedule?: RoutineSchedule;
  orderHints?: Partial<Record<RoutineSlot, number>>;
}

export interface Preferences {
  theme: ThemeMode;
  routineScope: RoutineScope;
  remindersEnabled: boolean;
  reminderTimes: Record<RoutineSlot, string>;
  browserNotifications: boolean;
  goalType: GoalType;
  goalDaysPerWeek: number;
}

export interface Profile {
  name: string;
  onboardingComplete: boolean;
  joinedAt: string;
}

export interface RoutineLog {
  checked: string[];
  completed: boolean;
  completedAt?: string;
}

export interface DayLog {
  am?: RoutineLog;
  pm?: RoutineLog;
  questClaims?: Record<string, true>;
}

export type XpKind = 'step' | 'bonus' | 'quest';

export interface XpEvent {
  id: string;
  kind: XpKind;
  amount: number;
  label: string;
  dateKey: string;
  routine?: RoutineSlot;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  date: string;
  title: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface JournalInput {
  date: string;
  title: string;
  note: string;
}

export interface StoredPhoto {
  id: string;
  date: string;
  caption: string;
  blob: Blob;
  createdAt: string;
  width: number;
  height: number;
}

export interface DermaState {
  version: 1;
  profile: Profile;
  preferences: Preferences;
  customCategories: CustomCategory[];
  products: Product[];
  routineOrder: RoutineOrder;
  days: Record<string, DayLog>;
  /** Saved required-day answers for past dates so schedule edits never rewrite freeze history. */
  dayRequirements: Record<string, boolean>;
  xpEvents: XpEvent[];
  journal: JournalEntry[];
  /** Achievement id mapped to the ISO timestamp when it was unlocked. */
  achievements: Record<string, string>;
  celebratedLevel: number;
  celebratedMilestones: number[];
  /** True once the user deletes a product or removes the example routine. */
  examplesDismissed: boolean;
}
