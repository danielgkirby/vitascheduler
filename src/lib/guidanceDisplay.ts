import type { Fact } from '@intelligence/schema';
import { explainFact } from '@intelligence/explanations';
export function groupGuidanceFacts(facts: Fact[]) {
  const groups = new Map<Fact['kind'], Fact[]>();
  const seen = new Set<string>();
  for (const fact of facts) {
    const key = JSON.stringify([fact.kind, fact.strength, fact.value, fact.relation, fact.minMinutes, fact.maxMinutes,
      fact.target, fact.targetKind, fact.importance, explainFact(fact).replace(/\s+/g, ' ').trim(), fact.evidence.quote.replace(/\s+/g, ' ').trim()]);
    if (seen.has(key)) continue;
    seen.add(key);
    const group = groups.get(fact.kind) ?? [];
    group.push(fact); groups.set(fact.kind, group);
  }
  return [...groups].map(([kind, items]) => ({ kind, items }));
}
export const FACT_LABELS: Record<Fact['kind'], string> = { purpose: 'Purpose', warning: 'Warnings', food: 'Food', empty_stomach: 'Empty stomach', preference: 'Timing preferences', water: 'Water', do_not_crush: 'Handling instructions', separation: 'Separation' };

export function shortSourceExcerpt(text: string, limit = 240): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= limit) return normalized;
  if (limit <= 3) return '.'.repeat(Math.max(0, limit));
  const bodyLimit = limit - 3;
  const boundary = normalized.lastIndexOf(' ', bodyLimit);
  return normalized.slice(0, boundary > 0 ? boundary : bodyLimit).trimEnd() + '...';
}
export function prominentWarning(fact: Fact): boolean {
  return fact.kind === 'warning' && (fact.importance !== 'unspecified' || /\b(?:do not|must not|should not|never|avoid|contraindicat\w*|seek immediate|emergency)\b/i.test(fact.text));
}
