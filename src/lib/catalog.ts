import type { CustomCategory, ProductCategory, RoutineSlot, RoutineScope } from './types';

export const BUILT_IN_CATEGORIES: ProductCategory[] = [
  { id: 'cleanser', name: 'Cleanser', builtin: true },
  { id: 'moisturizer', name: 'Moisturizer', builtin: true },
  { id: 'sunscreen', name: 'Sunscreen', builtin: true },
  { id: 'serum', name: 'Serum', builtin: true },
  { id: 'toner', name: 'Toner', builtin: true },
  { id: 'treatment', name: 'Treatment', builtin: true },
];

export const ROUTINE_SCOPE_LABELS: Record<RoutineScope, string> = {
  am: 'Morning only',
  pm: 'Evening only',
  both: 'Morning & evening',
};

export function getActiveRoutines(scope: RoutineScope): RoutineSlot[] {
  if (scope === 'both') return ['am', 'pm'];
  return [scope];
}

export function isRoutineActive(scope: RoutineScope, slot: RoutineSlot): boolean {
  return scope === 'both' || scope === slot;
}

export function getAllCategories(customCategories: CustomCategory[]): ProductCategory[] {
  return [
    ...BUILT_IN_CATEGORIES,
    ...customCategories.map((category) => ({
      id: category.id,
      name: category.name,
      builtin: false,
    })),
  ];
}

export function getCategoryName(categoryId: string, customCategories: CustomCategory[]): string {
  const category = getAllCategories(customCategories).find((item) => item.id === categoryId);
  return category?.name ?? 'Other';
}

export function createId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${randomPart}`;
}
