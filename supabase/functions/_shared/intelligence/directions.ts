// Conservative verification of AI-proposed supplement directions. Ambiguous text stays manual.
export function explicitDirections(quote: string): { dose: string; perDay: number } | null {
  if (/\b(if|unless|except|as needed|as directed|up to|or|children|pregnant|nursing|not|never|weekly|monthly|maximum|minimum)\b|\bfor\s+\d+\s+days?\b|\d\s*[-\u2013]\s*\d|\b(?:one|two|three)\s+to\b/i.test(quote)) return null;
  const doses = [...quote.matchAll(/\b(?:take|chew|swallow)\s+((?:[1-8]|one|two|three|four|five|six|seven|eight)\s+(?:tablets?|caplets?|capsules?|softgels?|gummies))\b/gi)];
  if (doses.length !== 1) return null;
  const frequency = /\b(once|twice|three times|four times|[1-8] times)\s+(?:a day|per day|daily)\b/i.exec(quote);
  const words: Record<string, number> = { once: 1, twice: 2, 'three times': 3, 'four times': 4 };
  const perDay = frequency ? words[frequency[1].toLowerCase()] ?? Number(frequency[1][0]) : /\b(?:daily|once a day|once per day)\b/i.test(quote) && !/\btimes\b/i.test(quote) ? 1 : 0;
  return perDay ? { dose: doses[0][1], perDay } : null;
}
