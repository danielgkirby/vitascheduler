import { describe, expect, it } from 'vitest';
import { groupGuidanceFacts, shortSourceExcerpt, prominentWarning } from '../src/lib/guidanceDisplay';
import { fact } from './fixtures';
describe('grouped source guidance', () => {
  it('groups repeated labels while retaining every distinct paragraph', () => {
    const first = fact('Synthetic purpose paragraph one.');
    const second = fact('Synthetic purpose paragraph two.');
    const warning = fact('Synthetic warning paragraph, with its full qualification.', { kind: 'warning' });
    const groups = groupGuidanceFacts([first, warning, second, first, warning]);
    expect(groups.map(({ kind }) => kind)).toEqual(['purpose', 'warning']);
    expect(groups[0].items).toEqual([first, second]);
    expect(groups[1].items).toEqual([warning]);
    expect(groups[1].items[0].evidence.quote).toContain('full qualification');
  });
  it('does not merge separate timing facts backed by the same paragraph', () => {
    const text = 'Synthetic: separate test ingredients by one hour before or two hours after.';
    const before = fact(text, { kind: 'separation', relation: 'before_item', minMinutes: 60, target: 'test ingredients', targetKind: 'ingredient' });
    const after = fact(text, { kind: 'separation', relation: 'after_item', minMinutes: 120, target: 'test ingredients', targetKind: 'ingredient' });
    expect(groupGuidanceFacts([before, after])[0].items).toHaveLength(2);
  });
  it('uses a short literal excerpt rather than inventing a medical summary', () => {
    expect(shortSourceExcerpt('A complete short source statement.')).toBe('A complete short source statement.');
    expect(shortSourceExcerpt('One two three four five six seven.', 18)).toBe('One two three...');
  });
  it('keeps explicit avoidance and important warnings prominent', () => {
    expect(prominentWarning(fact('Synthetic: do not take with the test product.', { kind: 'warning' }))).toBe(true);
    expect(prominentWarning(fact('Synthetic source warning.', { kind: 'warning', importance: 'warning' }))).toBe(true);
    expect(prominentWarning(fact('Synthetic background information.', { kind: 'warning' }))).toBe(false);
  });

});
