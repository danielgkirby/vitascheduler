import type { Fact } from './schema.ts';
function duration(value: number) { return value % 60 === 0 ? `${value / 60} hour${value === 60 ? '' : 's'}` : `${value} minute${value === 1 ? '' : 's'}`; }
export function explainFact(fact: Fact): string {
  const prefix = fact.strength === 'preferred' ? 'Source preference: ' : 'Source direction: ';
  if (fact.kind === 'food') return prefix + (fact.value === 'with_food' ? 'take with a meal.' : fact.value === 'either' ? 'may be taken with or without food.' : 'food timing needs the source instructions below.');
  if (fact.kind === 'preference') return `Source preference: ${fact.value}. Fixed prescription times take priority.`;
  if (fact.kind === 'empty_stomach' && fact.minMinutes !== null) return prefix + `${fact.maxMinutes !== null ? `${fact.minMinutes}–${fact.maxMinutes} minutes` : `at least ${duration(fact.minMinutes)}`} ${fact.relation === 'before_meal' ? 'before' : 'after'} ${/breakfast/i.test(fact.text) ? 'breakfast' : 'a meal'}, on an empty stomach.`;
  if (fact.kind === 'separation' && fact.minMinutes !== null) return prefix + `at least ${duration(fact.minMinutes)} ${fact.relation === 'before_item' ? 'before' : fact.relation === 'after_item' ? 'after' : 'apart from'} ${fact.target}.`;
  if (fact.kind === 'do_not_crush') return 'Follow the source’s crushing/splitting restriction below.';
  if (fact.kind === 'water') return 'Follow the source’s water instructions below.';
  return fact.text;
}
