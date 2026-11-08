/** Splits a height in total inches into whole feet and the remaining inches (one decimal place). */
export function splitHeight(totalInches: number): { feet: number; inches: number } {
  const rounded = Math.round(totalInches * 10) / 10;
  const feet = Math.floor(rounded / 12);
  const inches = Math.round((rounded - feet * 12) * 10) / 10;
  return { feet, inches };
}

/** Formats a height in total inches as e.g. "5 ft 10 in". */
export function formatHeight(totalInches: number): string {
  const { feet, inches } = splitHeight(totalInches);
  return `${feet} ft ${inches} in`;
}
