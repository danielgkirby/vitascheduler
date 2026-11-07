import { createWorker } from 'tesseract.js';
import type { ReferenceItem } from '@/types';

export interface LabelDetails {
  dosage: string | null;
  pillCount: number | null;
}

export interface LabelReading extends LabelDetails {
  text: string;
  reference: ReferenceItem | null;
  firstLine: string | null;
}

const MIN_MATCH_LENGTH = 4;
const DOSAGE_PATTERN = /\b(\d+(?:\.\d+)?)\s*(mcg|µg|mg|g|iu|ml|%)(?![a-z])/i;
const COUNT_PATTERNS = [
  /\b(?:qty|quantity|count|contains)\s*[:.]?\s*(\d{1,4})\b/i,
  /\b(\d{1,4})\s*(?:tablets?|tabs?|capsules?|caps?|caplets?|softgels?|pills?|count|ct)\b/i,
];

export const NO_LABEL_DETAILS: LabelDetails = { dosage: null, pillCount: null };

export interface BottleReader {
  barcode(image: HTMLCanvasElement): Promise<string | null>;
  ocr(image: HTMLCanvasElement): Promise<string>;
}
export const browserBottleReader: BottleReader = {
  async barcode(image) {
    const Detector = (globalThis as unknown as { BarcodeDetector?: new (options: { formats: string[] }) => { detect(image: HTMLCanvasElement): Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!Detector) return null;
    try { return (await new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] }).detect(image))[0]?.rawValue ?? null; }
    catch { return null; }
  },
  ocr: readLabelText,
};
export async function readBottle(image: HTMLCanvasElement, provider: BottleReader = browserBottleReader) {
  const barcode = await provider.barcode(image);
  const text = await provider.ocr(image);
  const details = interpretLabel(text, []);
  return { barcode, name: details.firstLine ?? '', strength: details.dosage, form: /\b(tablet|capsule|softgel|liquid|injection)s?\b/i.exec(text)?.[1] ?? null,
    ndc: /\bNDC\s*[:#]?\s*(\d{4,5}-\d{3,4}-\d{1,2})\b/i.exec(text)?.[1] ?? null };
}

export async function readLabelText(image: HTMLCanvasElement): Promise<string> {
  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

function findPillCount(text: string): number | null {
  for (const pattern of COUNT_PATTERNS) {
    const match = pattern.exec(text);
    if (match) {
      const value = Number(match[1]);
      if (Number.isInteger(value) && value > 0) return value;
    }
  }
  return null;
}

export function interpretLabel(text: string, references: ReferenceItem[]): LabelReading {
  const haystack = text.toLowerCase();

  let reference: ReferenceItem | null = null;
  for (const candidate of references) {
    const name = candidate.name.toLowerCase();
    if (name.length < MIN_MATCH_LENGTH || !haystack.includes(name)) continue;
    if (reference === null || name.length > reference.name.length) reference = candidate;
  }

  const dosageMatch = DOSAGE_PATTERN.exec(text);
  const dosage = dosageMatch ? `${dosageMatch[1]} ${dosageMatch[2].toLowerCase()}` : null;

  const firstLine =
    text
      .split('\n')
      .map((line) => line.trim())
      .find((line) => /[a-z]{3}/i.test(line)) ?? null;

  return { text, reference, dosage, pillCount: findPillCount(text), firstLine };
}
