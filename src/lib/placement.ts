import { ALL_DAYS } from '@/lib/doses';
import { minutesOfDay, formatTimeOfDay } from '@/lib/dates';
import { SLOT_LABELS, SLOT_TIMES, findCandidateInteractions, findTimingForName } from '@/lib/guidance';
import { MEAL_LABELS } from '@/lib/mealTimes';
import type {
  InteractionPair,
  MealClock,
  MealKey,
  Medication,
  ScheduleInput,
  TimingGuidance,
} from '@/types';

const SEARCH_STEP_MINUTES = 30;
const SEARCH_WINDOW_MINUTES = 6 * 60;
const LATEST_START_MINUTES = 23 * 60 + 30;
const BEDTIME_AFTER_DINNER_MINUTES = 3 * 60;
const SHARED_SLOT_WINDOW_MINUTES = 90;
const MEAL_ORDER: MealKey[] = ['breakfast', 'lunch', 'dinner'];

export interface MedicationPlan {
  schedule: ScheduleInput;
  anchorLabel: string;
  reason: string;
  shifted: boolean;
  unresolved: boolean;
}

interface Anchor {
  label: string;
  minutes: number;
}

interface SpacingRule {
  minutes: number;
  limit: number;
  partner: string;
}

function toClock(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/** Anchors to the meal for this time slot; null when the person skips that meal. */
function anchorForGuidance(guidance: TimingGuidance, meals: MealClock): Anchor | null {
  switch (guidance.time_slot) {
    case 'morning':
      return meals.breakfast ? { label: MEAL_LABELS.breakfast, minutes: minutesOfDay(meals.breakfast) } : null;
    case 'midday':
      return meals.lunch ? { label: MEAL_LABELS.lunch, minutes: minutesOfDay(meals.lunch) } : null;
    case 'evening':
      return meals.dinner ? { label: MEAL_LABELS.dinner, minutes: minutesOfDay(meals.dinner) } : null;
    case 'bedtime':
      return meals.dinner
        ? {
            label: 'Bedtime',
            minutes: Math.min(minutesOfDay(meals.dinner) + BEDTIME_AFTER_DINNER_MINUTES, LATEST_START_MINUTES),
          }
        : null;
  }
}

/** The meal with the fewest doses near it, among the meals the person actually eats. */
function leastBusyMealAnchor(cabinet: Medication[], meals: MealClock): Anchor | null {
  const schedules = cabinet
    .flatMap((m) => m.medication_schedules)
    .filter((s) => s.is_active && s.days_of_week.length > 0);
  const candidates = MEAL_ORDER.flatMap((key) => {
    const time = meals[key];
    return time ? [{ label: MEAL_LABELS[key], minutes: minutesOfDay(time) }] : [];
  });
  if (candidates.length === 0) return null;
  const loads = candidates.map(
    (candidate) =>
      schedules.filter(
        (s) => Math.abs(minutesOfDay(s.time_of_day) - candidate.minutes) <= SHARED_SLOT_WINDOW_MINUTES,
      ).length,
  );
  return candidates[loads.indexOf(Math.min(...loads))];
}

export function planMedication(
  name: string,
  cabinet: Medication[],
  timing: TimingGuidance[],
  pairs: InteractionPair[],
  meals: MealClock | null,
): MedicationPlan {
  const guidance = findTimingForName(name, timing);
  const slot = guidance?.time_slot ?? 'morning';
  let anchor: Anchor = { label: SLOT_LABELS[slot], minutes: minutesOfDay(SLOT_TIMES[slot]) };
  if (meals) {
    // Falls back to the default slot time when the person skips the relevant meal(s).
    anchor = (guidance ? anchorForGuidance(guidance, meals) : leastBusyMealAnchor(cabinet, meals)) ?? anchor;
  }
  const base = anchor.minutes;

  const spacing: SpacingRule[] = findCandidateInteractions(name, cabinet, pairs)
    .filter((item) => item.pair.separate_hours > 0)
    .flatMap((item) =>
      item.partner.medication_schedules
        .filter((s) => s.is_active && s.days_of_week.length > 0)
        .map((s) => ({
          minutes: minutesOfDay(s.time_of_day),
          limit: item.pair.separate_hours * 60,
          partner: item.partner.name,
        })),
    );

  const conflictAt = (candidate: number) =>
    spacing.find((rule) => Math.abs(candidate - rule.minutes) < rule.limit);
  const initialConflict = conflictAt(base);

  let time: number | null = null;
  for (let offset = 0; offset <= SEARCH_WINDOW_MINUTES; offset += SEARCH_STEP_MINUTES) {
    const candidate = base + offset;
    if (candidate > LATEST_START_MINUTES) break;
    if (!conflictAt(candidate)) {
      time = candidate;
      break;
    }
  }

  const unresolved = time === null;
  const chosen = time ?? base;
  const shifted = chosen !== base;

  const reasons: string[] = [
    guidance ? guidance.rationale : `Spread across your day, starting from ${anchor.label.toLowerCase()}.`,
  ];
  if (shifted && initialConflict) {
    reasons.push(
      `Moved to ${formatTimeOfDay(toClock(chosen))} to keep it ${initialConflict.limit / 60} hours or more from ${initialConflict.partner}.`,
    );
  }
  if (unresolved && initialConflict) {
    reasons.push(
      `It cannot be kept ${initialConflict.limit / 60} hours from ${initialConflict.partner} with these meal times. Ask a pharmacist before relying on this time.`,
    );
  }

  return {
    schedule: {
      id: null,
      time_of_day: toClock(chosen),
      days_of_week: [...ALL_DAYS],
      with_food: guidance?.with_food ?? false,
    },
    anchorLabel: anchor.label,
    reason: reasons.join(' '),
    shifted,
    unresolved,
  };
}

export { planSchedule, matchesIdentity, type Plan, type PlanningItem } from '@intelligence/scheduler';
