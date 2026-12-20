import type { Weekday } from './types';

const pad = (value: number) => String(value).padStart(2, '0');

export const ALL_WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export const WEEKDAY_OPTIONS: { value: Weekday; short: string; long: string }[] = [
  { value: 1, short: 'M', long: 'Monday' },
  { value: 2, short: 'T', long: 'Tuesday' },
  { value: 3, short: 'W', long: 'Wednesday' },
  { value: 4, short: 'T', long: 'Thursday' },
  { value: 5, short: 'F', long: 'Friday' },
  { value: 6, short: 'S', long: 'Saturday' },
  { value: 7, short: 'S', long: 'Sunday' },
];

/**
 * Formats a Date as a local YYYY-MM-DD key. Local calendar dates are used
 * everywhere so a routine never shifts to another day because of UTC offsets.
 */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Returns local noon for a date key, which keeps calendar math safe across DST. */
export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/** ISO weekday number for a local date key: 1 = Monday through 7 = Sunday. */
export function getWeekdayNumber(key: string): Weekday {
  const day = fromDateKey(key).getDay();
  return (day === 0 ? 7 : day) as Weekday;
}

export function formatWeekdayLong(key: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(fromDateKey(key));
}

export function normalizeWeekdays(days: unknown): Weekday[] {
  if (!Array.isArray(days)) return [...ALL_WEEKDAYS];
  const clean = Array.from(
    new Set(days.filter((value): value is Weekday => Number.isInteger(value) && value >= 1 && value <= 7)),
  ).sort((a, b) => a - b);
  return clean.length > 0 ? clean : [...ALL_WEEKDAYS];
}

/** Short label for a set of weekdays, e.g. 'Every day', 'Weekdays', or 'Mon · Wed · Fri'. */
export function formatScheduleDays(days: Weekday[] | undefined): string {
  const clean = normalizeWeekdays(days);
  if (clean.length === 7) return 'Every day';
  if (clean.length === 5 && clean.every((day) => day <= 5)) return 'Weekdays';
  if (clean.length === 2 && clean.includes(6) && clean.includes(7)) return 'Weekends';
  return clean
    .map((day) => WEEKDAY_OPTIONS.find((option) => option.value === day)?.long.slice(0, 3) ?? '')
    .join(' · ');
}

export function addDays(key: string, amount: number): string {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function diffDays(from: string, to: string): number {
  const a = fromDateKey(from);
  const b = fromDateKey(to);
  const aUtc = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const bUtc = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((bUtc - aUtc) / 86_400_000);
}

/** Monday-based start of the week. */
export function startOfWeek(key: string): string {
  const date = fromDateKey(key);
  const offset = (date.getDay() + 6) % 7;
  return addDays(key, -offset);
}

export function getWeekKeys(anchorKey: string): string[] {
  const start = startOfWeek(anchorKey);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function formatLongDate(key: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(fromDateKey(key));
}

export function formatMediumDate(key: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(fromDateKey(key));
}

export function formatShortDate(key: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(fromDateKey(key));
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1, 12));
}

export function formatMonthDayYear(key: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(fromDateKey(key));
}

export function formatWeekRange(startKey: string): string {
  const endKey = addDays(startKey, 6);
  const start = fromDateKey(startKey);
  const end = fromDateKey(endKey);
  const startMonth = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(start);
  const endMonth = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(end);
  if (start.getMonth() === end.getMonth()) {
    return `${startMonth} ${start.getDate()} – ${end.getDate()}`;
  }
  return `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}`;
}

export function weekdayInitial(key: string, length: 1 | 3 = 1): string {
  const label = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(fromDateKey(key));
  return label.slice(0, length);
}

export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function isValidTimeString(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function formatTime12h(value: string): string {
  if (!isValidTimeString(value)) return value;
  const [hours, minutes] = value.split(':').map(Number);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;
  return `${hour12}:${pad(minutes)} ${suffix}`;
}

export function getMonthDayKeys(year: number, monthIndex: number): string[] {
  const count = new Date(year, monthIndex + 1, 0).getDate();
  return Array.from({ length: count }, (_, index) =>
    toDateKey(new Date(year, monthIndex, index + 1, 12)),
  );
}

/** Monday-first weekday index (0 = Monday) for the first day of a month. */
export function firstWeekdayOffset(year: number, monthIndex: number): number {
  return (new Date(year, monthIndex, 1, 12).getDay() + 6) % 7;
}
