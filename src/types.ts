import type { GuidanceBundle, Intake } from '@intelligence/schema';

export type MedicationCategory = 'prescription' | 'vitamin' | 'mineral' | 'supplement' | 'other';

export const CATEGORY_LABELS: Record<MedicationCategory, string> = {
  prescription: 'Prescription',
  vitamin: 'Vitamin',
  mineral: 'Mineral',
  supplement: 'Supplement',
  other: 'Other',
};

export interface Medication {
  catalog_key?: string | null;
  intake?: Intake | null;
  id: string;
  name: string;
  category: MedicationCategory;
  dosage: string | null;
  form: string | null;
  color: string | null;
  imprint: string | null;
  notes: string | null;
  pill_count: number | null;
  refill_threshold: number;
  created_at: string;
  medication_schedules: MedicationSchedule[];
}

export interface MedicationSchedule {
  id: string;
  medication_id: string;
  time_of_day: string;
  days_of_week: number[];
  with_food: boolean;
  is_active: boolean;
  /** When this schedule was added. Doses before this day are not shown (they were never due). */
  created_at?: string;
}

export type DoseStatus = 'taken' | 'skipped' | 'postponed';

export interface DoseLog {
  id: string;
  schedule_id: string;
  log_date: string;
  status: DoseStatus;
  logged_at: string;
}

export interface ReferenceItem {
  id: string;
  name: string;
  category: MedicationCategory;
  common_use: string;
  typical_form: string;
  notes: string | null;
}

export interface GoalRecommendation {
  position: number;
  rationale: string;
  reference: ReferenceItem;
}

export interface HealthGoal {
  id: string;
  slug: string;
  title: string;
  summary: string;
  evidence_note: string;
  sort_order: number;
  recommendations: GoalRecommendation[];
}

export type TimeSlot = 'morning' | 'midday' | 'evening' | 'bedtime';

export interface TimingGuidance {
  term: string;
  time_slot: TimeSlot;
  with_food: boolean;
  rationale: string;
}

export type InteractionSeverity = 'major' | 'moderate' | 'minor';

export interface InteractionPair {
  term_a: string;
  term_b: string;
  severity: InteractionSeverity;
  separate_hours: number;
  summary: string;
}

export interface InteractionFinding {
  pair: InteractionPair;
  first: Medication;
  second: Medication;
  timingConflict: boolean;
}

export interface MedicationGuidance {
  official?: GuidanceBundle;
  prescribedDose?: string;
  explanations?: string[];
  timing: TimingGuidance | null;
  interactions: InteractionFinding[];
}

export type HelpingFor = 'self' | 'someone_else';

export type MealKey = 'breakfast' | 'lunch' | 'dinner';

export interface MealTimes {
  breakfast_time: string | null;
  lunch_time: string | null;
  dinner_time: string | null;
}

/** The meals a person eats, as "HH:MM". A meal they skip ("None") is simply missing. */
export type MealClock = Partial<Record<MealKey, string>>;

export interface SleepTimes {
  wake_time: string | null;
  bedtime: string | null;
}

export interface Profile extends MealTimes, SleepTimes {
  user_id: string;
  helping_for: HelpingFor;
  onboarding_completed: boolean;
  meal_times_skipped: boolean;
  weight_lbs: number | null;
  height_in: number | null;
  /** Birthday as "YYYY-MM-DD" (the app shows age from it). */
  birth_date: string | null;
}

export type BillingInterval = 'month' | 'year';

export interface BillingPlan {
  id: string;
  name: string;
  description: string;
  amount_cents: number;
  currency: string;
  interval: BillingInterval | null;
}

export type PurchaseStatus = 'pending' | 'active' | 'past_due' | 'canceled' | 'incomplete';

export interface Purchase {
  id: string;
  plan_id: string;
  mode: 'payment' | 'subscription';
  status: PurchaseStatus;
  current_period_end: string | null;
  created_at: string;
}

export interface MedicationInput {
  catalog_key?: string | null;
  intake?: Intake | null;
  name: string;
  category: MedicationCategory;
  dosage: string | null;
  form: string | null;
  color: string | null;
  imprint: string | null;
  notes: string | null;
  pill_count: number | null;
  refill_threshold: number;
}

export interface ScheduleInput {
  id: string | null;
  time_of_day: string;
  days_of_week: number[];
  with_food: boolean;
}

export type DoseState = 'missed' | 'due' | 'upcoming' | 'logged';

export interface DailyDose {
  key: string;
  medication: Medication;
  schedule: MedicationSchedule;
  time: string;
  status: DoseStatus | null;
  logId: string | null;
  state: DoseState;
}
