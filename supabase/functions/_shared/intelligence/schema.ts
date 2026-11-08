import { z } from 'zod';

export const SCHEMA_VERSION = '1';
export const PROMPT_VERSION = '5';
export const IdentitySchema = z.object({
  key: z.string().min(1).max(200), name: z.string().min(1).max(250),
  kind: z.enum(['medication', 'supplement', 'manual']),
  rxcui: z.string().regex(/^\d{1,12}$/).optional(), ndc: z.string().regex(/^[\d-]{10,14}$/).optional(),
  setId: z.string().regex(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i).optional(), ods: z.string().max(80).optional(), dsldId: z.string().regex(/^\d+$/).optional(),
  form: z.string().max(150).optional(), route: z.string().max(100).optional(), strength: z.string().max(100).optional(),
  ingredients: z.array(z.string().min(1).max(150)).max(100).default([]),
  classes: z.array(z.string().min(1).max(150)).max(50).default([]),
}).strict().superRefine((item, ctx) => {
  if (item.kind === 'medication' && (!item.rxcui || item.ods || item.dsldId)) ctx.addIssue({ code: 'custom', message: 'Medication identity must use RxNorm only.' });
  if (item.kind === 'supplement' && (item.rxcui || item.setId || Boolean(item.ods) === Boolean(item.dsldId))) ctx.addIssue({ code: 'custom', message: 'Choose one supplement source identity.' });
});
export type Identity = z.infer<typeof IdentitySchema>;

export const SourceSchema = z.object({
  type: z.enum(['dailymed', 'ods', 'dsld']), id: z.string().min(1), url: z.url(),
  scope: z.enum(['product', 'general']), version: z.string(), hash: z.string(), retrievedAt: z.iso.datetime(),
  sections: z.array(z.object({ id: z.string(), title: z.string(), text: z.string() }).strict()).min(1),
  product: IdentitySchema.optional(),
}).strict();
export type OfficialSource = z.infer<typeof SourceSchema>;

// All properties are required (nullable when inapplicable) for constrained decoding.
export const FactSchema = z.object({
  kind: z.enum(['purpose', 'food', 'empty_stomach', 'preference', 'water', 'do_not_crush', 'separation', 'warning']),
  strength: z.enum(['required', 'preferred', 'information']),
  value: z.enum(['with_food', 'without_food', 'either', 'unknown', 'morning', 'evening', 'bedtime', 'explicit']),
  text: z.string().min(1).max(2000),
  relation: z.enum(['before_meal', 'after_meal', 'separate', 'before_item', 'after_item']).nullable(),
  minMinutes: z.number().int().min(1).max(1440).nullable(),
  maxMinutes: z.number().int().min(0).max(1440).nullable(),
  target: z.string().min(2).max(150).nullable(), targetKind: z.enum(['ingredient', 'class']).nullable(),
  importance: z.enum(['unspecified', 'warning', 'avoid']),
  evidence: z.object({ sectionId: z.string().min(1), quote: z.string().min(12).max(2000) }).strict(),
}).strict();
export const LabelDirectionsSchema = z.object({
  dose: z.string().min(1).max(120), perDay: z.number().int().min(1).max(8),
  evidence: z.object({ sectionId: z.string().min(1), quote: z.string().min(12).max(2000) }).strict(),
}).strict();
export const ExtractionSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION), confidence: z.enum(['supported', 'insufficient_evidence']),
  facts: z.array(FactSchema).max(60),
  directions: LabelDirectionsSchema.nullable().optional(),
}).strict();
export type Fact = z.infer<typeof FactSchema>;
export type Extraction = z.infer<typeof ExtractionSchema>;
export interface GuidanceBundle {
  identity: Identity; source: OfficialSource; extraction: Extraction | null;
  status: 'validated' | 'rejected' | 'insufficient_evidence';
  errors: string[]; cacheHit: boolean; extractionId?: string;
}

const ClockSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const PreferencesSchema = z.object({
  wake: ClockSchema, bedtime: ClockSchema,
  meals: z.array(ClockSchema).min(1).max(6),
  unavailable: z.array(z.object({ start: ClockSchema, end: ClockSchema }).strict().refine((v) => v.start < v.end)).max(20),
}).strict().refine((v) => v.wake < v.bedtime, 'Overnight routines require manual timing confirmation.');
export type SchedulePreferences = z.infer<typeof PreferencesSchema>;
export const DEFAULT_PREFERENCES: SchedulePreferences = { wake: '07:00', bedtime: '22:00', meals: ['08:00', '13:00', '19:00'], unavailable: [] };
export const IntakeSchema = z.object({
  prescribedDose: z.string().trim().min(1).max(120), perDay: z.number().int().min(1).max(8),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine((days) => new Set(days).size === days.length),
  fixedTimes: z.array(ClockSchema).max(8).refine((times) => new Set(times).size === times.length),
  instructions: z.string().max(1000), confirmed: z.literal(true),
  identity: IdentitySchema.nullable().default(null),
  explanations: z.array(z.string().max(2000)).max(65).default([]),
  sourceHash: z.string().regex(/^[a-f0-9]{64}$/).nullable().optional(),
}).strict();
export type Intake = z.infer<typeof IntakeSchema>;
