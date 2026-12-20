import {
  BookOpen,
  CalendarDays,
  Cloud,
  Crown,
  Droplets,
  FlaskConical,
  Flame,
  Layers,
  Medal,
  MoonStar,
  Sparkles,
  Sun,
  SunMoon,
  Tag,
  Trophy,
  Waves,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import type { AchievementIconKey } from '../../lib/gamification';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  cleanser: Droplets,
  moisturizer: Cloud,
  sunscreen: Sun,
  serum: FlaskConical,
  toner: Waves,
  treatment: Sparkles,
};

const CATEGORY_TONES: Record<string, string> = {
  sunscreen: 'warm',
  treatment: 'warm',
  moisturizer: 'soft',
};

export function CategoryBadge({
  categoryId,
  size = 'md',
}: {
  categoryId: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const Icon = CATEGORY_ICONS[categoryId] ?? Tag;
  const tone = CATEGORY_TONES[categoryId] ?? 'sage';
  const iconSize = size === 'sm' ? 15 : size === 'lg' ? 24 : 19;
  return (
    <span className={`category-badge category-badge--${tone} category-badge--${size}`} aria-hidden="true">
      <Icon size={iconSize} strokeWidth={1.9} />
    </span>
  );
}

const ACHIEVEMENT_ICONS: Record<AchievementIconKey, LucideIcon> = {
  sparkles: Sparkles,
  flame: Flame,
  calendar: CalendarDays,
  trophy: Trophy,
  layers: Layers,
  sunmoon: SunMoon,
  wind: Wind,
  moon: MoonStar,
  book: BookOpen,
  medal: Medal,
  crown: Crown,
};

export function AchievementBadge({
  icon,
  unlocked = true,
  size = 'md',
}: {
  icon: AchievementIconKey;
  unlocked?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const Icon = ACHIEVEMENT_ICONS[icon] ?? Sparkles;
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 26 : 21;
  return (
    <span
      className={`achievement-badge achievement-badge--${size} ${unlocked ? 'is-unlocked' : 'is-locked'}`}
      aria-hidden="true"
    >
      <Icon size={iconSize} strokeWidth={1.9} />
    </span>
  );
}

export function RoutineSlotIcon({ slot, size = 18 }: { slot: 'am' | 'pm'; size?: number }) {
  return slot === 'am' ? (
    <Sun size={size} strokeWidth={1.9} aria-hidden="true" />
  ) : (
    <MoonStar size={size} strokeWidth={1.9} aria-hidden="true" />
  );
}
