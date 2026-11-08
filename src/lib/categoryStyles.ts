import type { MedicationCategory } from '@/types';

export type CategoryFilter = 'all' | MedicationCategory;

// Tailwind's -600 shades match the brand palette hexes (#2563EB, #16A34A, #EA580C, #0D9488).
// Text and filled surfaces use the -700/-800 shades so white and dark text meet WCAG AA.

export const CATEGORY_CHIP_CLASSES: Record<MedicationCategory, string> = {
  prescription: 'bg-blue-50 text-blue-800 ring-blue-200',
  vitamin: 'bg-green-50 text-green-800 ring-green-200',
  mineral: 'bg-orange-50 text-orange-800 ring-orange-200',
  supplement: 'bg-teal-50 text-teal-800 ring-teal-200',
  other: 'bg-slate-100 text-slate-700 ring-slate-300',
};

export const CATEGORY_DOT_CLASSES: Record<MedicationCategory, string> = {
  prescription: 'bg-blue-600',
  vitamin: 'bg-green-600',
  mineral: 'bg-orange-600',
  supplement: 'bg-teal-600',
  other: 'bg-slate-400',
};

const FILTER_ACTIVE_CLASSES: Record<CategoryFilter, string> = {
  all: 'border-slate-900 bg-slate-900 text-white shadow-sm',
  prescription: 'border-blue-700 bg-blue-700 text-white shadow-sm',
  vitamin: 'border-green-700 bg-green-700 text-white shadow-sm',
  mineral: 'border-orange-700 bg-orange-700 text-white shadow-sm',
  supplement: 'border-teal-700 bg-teal-700 text-white shadow-sm',
  other: 'border-slate-700 bg-slate-700 text-white shadow-sm',
};

const FILTER_INACTIVE_CLASSES: Record<CategoryFilter, string> = {
  all: 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50',
  prescription: 'border-blue-300 bg-white text-blue-700 hover:bg-blue-50',
  vitamin: 'border-green-300 bg-white text-green-700 hover:bg-green-50',
  mineral: 'border-orange-300 bg-white text-orange-700 hover:bg-orange-50',
  supplement: 'border-teal-300 bg-white text-teal-700 hover:bg-teal-50',
  other: 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
};

export function categoryFilterClasses(filter: CategoryFilter, active: boolean): string {
  return active ? FILTER_ACTIVE_CLASSES[filter] : FILTER_INACTIVE_CLASSES[filter];
}
