import { SLOT_TIMES, findCandidateInteractions, findTimingForName } from '@/lib/guidance';
import { minutesOfDay } from '@/lib/dates';
import type { InteractionPair, Medication, ScheduleInput, TimeSlot, TimingGuidance } from '@/types';

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const SEARCH_STEP_MINUTES = 30;
const SEARCH_WINDOW_MINUTES = 12 * 60;
const LATEST_START_MINUTES = 23 * 60 + 30;

export interface MedicationPlan {
  schedule: ScheduleInput;
  slot: TimeSlot;
  hasGuidance: boolean;
  shifted: boolean;
}

function toClock(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function planMedication(
  name: string,
  cabinet: Medication[],
  timing: TimingGuidance[],
  pairs: InteractionPair[],
): MedicationPlan {
  const guidance = findTimingForName(name, timing);
  const slot: TimeSlot = guidance?.time_slot ?? 'morning';
  const base = minutesOfDay(SLOT_TIMES[slot]);

  const spacing = findCandidateInteractions(name, cabinet, pairs)
    .filter((item) => item.pair.separate_hours > 0)
    .flatMap((item) =>
      item.partner.medication_schedules
        .filter((s) => s.is_active && s.days_of_week.length > 0)
        .map((s) => ({ minutes: minutesOfDay(s.time_of_day), limit: item.pair.separate_hours * 60 })),
    );

  const isClear = (candidate: number) =>
    spacing.every((rule) => Math.abs(candidate - rule.minutes) >= rule.limit);

  let time = base;
  for (let offset = 0; offset <= SEARCH_WINDOW_MINUTES; offset += SEARCH_STEP_MINUTES) {
    const candidate = base + offset;
    if (candidate > LATEST_START_MINUTES) break;
    if (isClear(candidate)) {
      time = candidate;
      break;
    }
  }

  return {
    schedule: {
      id: null,
      time_of_day: toClock(time),
      days_of_week: EVERY_DAY,
      with_food: guidance?.with_food ?? false,
    },
    slot,
    hasGuidance: guidance !== null,
    shifted: time !== base,
  };
}
