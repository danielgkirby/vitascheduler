import type { GuidanceBundle, Intake } from '@intelligence/schema';
import { minutesOfDay } from '@/lib/dates';
import type {
  InteractionFinding,
  InteractionPair,
  Medication,
  MedicationGuidance,
  ReferenceItem,
  TimeSlot,
  TimingGuidance,
} from '@/types';

export const SLOT_LABELS: Record<TimeSlot, string> = {
  morning: 'Morning',
  midday: 'Midday',
  evening: 'Evening',
  bedtime: 'Bedtime',
};

export const SLOT_TIMES: Record<TimeSlot, string> = {
  morning: '08:00',
  midday: '12:30',
  evening: '19:00',
  bedtime: '21:30',
};

function matchesTerm(name: string, term: string): boolean {
  return name.toLowerCase().includes(term);
}

export function findTimingForName(name: string, timing: TimingGuidance[]): TimingGuidance | null {
  let best: TimingGuidance | null = null;
  for (const row of timing) {
    if (!matchesTerm(name, row.term)) continue;
    if (best === null || row.term.length > best.term.length) best = row;
  }
  return best;
}

function hasTimingConflict(a: Medication, b: Medication, hours: number): boolean {
  if (hours === 0) return false;
  const limit = hours * 60;
  return a.medication_schedules.some(
    (sa) =>
      sa.is_active &&
      b.medication_schedules.some(
        (sb) =>
          sb.is_active &&
          sa.days_of_week.some((day) => sb.days_of_week.includes(day)) &&
          Math.abs(minutesOfDay(sa.time_of_day) - minutesOfDay(sb.time_of_day)) < limit,
      ),
  );
}

export function findInteractions(medications: Medication[], pairs: InteractionPair[]): InteractionFinding[] {
  const findings: InteractionFinding[] = [];
  const seen = new Set<string>();

  for (const pair of pairs) {
    const aItems = medications.filter((m) => matchesTerm(m.name, pair.term_a));
    const bItems = medications.filter((m) => matchesTerm(m.name, pair.term_b));

    for (const first of aItems) {
      for (const second of bItems) {
        if (first.id === second.id) continue;
        const key = [pair.term_a, pair.term_b, first.id, second.id].sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        findings.push({
          pair,
          first,
          second,
          timingConflict: hasTimingConflict(first, second, pair.separate_hours),
        });
      }
    }
  }

  const severityRank = { major: 0, moderate: 1, minor: 2 };
  return findings.sort((a, b) => severityRank[a.pair.severity] - severityRank[b.pair.severity]);
}

function currentExplanations(intake: Intake, bundle: GuidanceBundle | undefined): string[] {
  if (bundle?.status === 'validated' && bundle.source.hash === intake.sourceHash
      && Date.now() - Date.parse(bundle.source.retrievedAt) <= 86_400_000) {
    return intake.explanations;
  }
  return ['Times follow your saved directions. Refresh official information and regenerate to check current source timing.'];
}

export function buildGuidanceIndex(
  medications: Medication[],
  timing: TimingGuidance[],
  pairs: InteractionPair[],
  bundles: Map<string, GuidanceBundle> = new Map(),
): Map<string, MedicationGuidance> {
  const index = new Map<string, MedicationGuidance>(
    medications.map((medication) => [
      medication.id,
      {
        timing: medication.intake ? null : findTimingForName(medication.name, timing),
        interactions: [],
        official: medication.catalog_key ? bundles.get(medication.catalog_key) : undefined,
        prescribedDose: medication.intake?.prescribedDose,
        explanations: medication.intake
          ? currentExplanations(medication.intake, medication.catalog_key ? bundles.get(medication.catalog_key) : undefined)
          : undefined,
      },
    ]),
  );

  for (const finding of findInteractions(medications, pairs)) {
    index.get(finding.first.id)?.interactions.push(finding);
    index.get(finding.second.id)?.interactions.push(finding);
  }

  return index;
}

export function findingKey(finding: InteractionFinding): string {
  return `${finding.first.id}-${finding.second.id}-${finding.pair.term_a}-${finding.pair.term_b}`;
}

export interface CandidateInteraction {
  pair: InteractionPair;
  partner: Medication;
}

export function findCandidateInteractions(
  name: string,
  medications: Medication[],
  pairs: InteractionPair[],
): CandidateInteraction[] {
  const results: CandidateInteraction[] = [];
  for (const pair of pairs) {
    const partnerTerms: string[] = [];
    if (matchesTerm(name, pair.term_a)) partnerTerms.push(pair.term_b);
    if (matchesTerm(name, pair.term_b)) partnerTerms.push(pair.term_a);
    for (const term of partnerTerms) {
      for (const partner of medications) {
        if (matchesTerm(partner.name, term)) results.push({ pair, partner });
      }
    }
  }
  const severityRank = { major: 0, moderate: 1, minor: 2 };
  return results.sort((a, b) => severityRank[a.pair.severity] - severityRank[b.pair.severity]);
}

export function identifyReference(medication: Medication, references: ReferenceItem[]): ReferenceItem | null {
  const words = (value: string) => ` ${value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const name = words(medication.name);
  return references.filter((reference) => name.includes(words(reference.name)))
    .sort((a, b) => b.name.length - a.name.length)[0] ?? null;
}
