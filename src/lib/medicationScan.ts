import { PSM, createWorker } from 'tesseract.js';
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

const MIN_OCR_EDGE = 2000;
const MAX_OCR_EDGE = 3000;
const FUZZY_MIN_TOKEN_LENGTH = 5;
const CONTRAST_PERCENTILE = 0.01;
const DOSAGE_PATTERN = /\b(\d+(?:\.\d+)?)\s*(mcg|µg|mg|mq|g|iu|ml|%)(?![a-z])/i;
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
  ocr: async (image) => (await readLabelText(image)).text,
};
export async function readBottle(image: HTMLCanvasElement, provider: BottleReader = browserBottleReader) {
  const barcode = await provider.barcode(image);
  const text = await provider.ocr(image);
  const details = interpretLabel(text, []);
  return { barcode, name: details.firstLine ?? '', strength: details.dosage, form: /\b(tablet|capsule|softgel|liquid|injection)s?\b/i.exec(text)?.[1] ?? null,
    ndc: /\bNDC\s*[:#]?\s*(\d{4,5}-\d{3,4}-\d{1,2})\b/i.exec(text)?.[1] ?? null };
}

export function prepareLabelImage(source: HTMLCanvasElement): HTMLCanvasElement {
  const longest = Math.max(source.width, source.height);
  const target = Math.min(MAX_OCR_EDGE, Math.max(MIN_OCR_EDGE, longest));
  const scale = target / longest;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return source;

  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const frame = context.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = frame.data;

  const luminance = new Uint8Array(pixels.length / 4);
  const histogram = new Uint32Array(256);
  for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
    const value = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
    luminance[p] = value;
    histogram[value]++;
  }

  const trim = luminance.length * CONTRAST_PERCENTILE;
  let low = 0;
  let seen = 0;
  while (low < 255 && seen + histogram[low] < trim) seen += histogram[low++];
  let high = 255;
  seen = 0;
  while (high > 0 && seen + histogram[high] < trim) seen += histogram[high--];
  const range = Math.max(1, high - low);

  for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
    const stretched = Math.min(255, Math.max(0, ((luminance[p] - low) * 255) / range));
    pixels[i] = pixels[i + 1] = pixels[i + 2] = stretched;
  }
  context.putImageData(frame, 0, 0);
  return canvas;
}

export interface LabelOcr {
  text: string;
  prepared: HTMLCanvasElement;
}

export async function readLabelText(image: HTMLCanvasElement): Promise<LabelOcr> {
  const prepared = prepareLabelImage(image);
  const worker = await createWorker('eng');
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
    const { data } = await worker.recognize(prepared);
    return { text: data.text, prepared };
  } finally {
    await worker.terminate();
  }
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[b.length];
}

function tokenAppears(token: string, words: string[]): boolean {
  return words.some(
    (word) =>
      word === token ||
      (token.length >= FUZZY_MIN_TOKEN_LENGTH &&
        Math.abs(word.length - token.length) <= 1 &&
        editDistance(word, token) <= 1),
  );
}

function nameAliases(name: string): string[][] {
  const parentheticals = [...name.matchAll(/\(([^)]*)\)/g)].map((match) => match[1]);
  const main = name.replace(/\([^)]*\)/g, ' ');
  return [main, ...parentheticals]
    .map(normalizeWords)
    .filter((tokens) => tokens.length > 0);
}

export function findReference(text: string, references: ReferenceItem[]): ReferenceItem | null {
  const words = normalizeWords(text);
  let best: ReferenceItem | null = null;
  let bestScore = 0;

  for (const candidate of references) {
    for (const tokens of nameAliases(candidate.name)) {
      if (!tokens.every((token) => tokenAppears(token, words))) continue;
      const score = tokens.reduce((total, token) => total + token.length, 0);
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
  }
  return best;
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

function findDosage(text: string): string | null {
  const match = DOSAGE_PATTERN.exec(text);
  if (!match) return null;
  const unit = match[2].toLowerCase() === 'mq' ? 'mg' : match[2].toLowerCase();
  return `${match[1]} ${unit}`;
}

export function interpretLabel(text: string, references: ReferenceItem[]): LabelReading {
  const firstLine =
    text
      .split('\n')
      .map((line) => line.trim())
      .find((line) => /[a-z]{3}/i.test(line)) ?? null;

  return {
    text,
    reference: findReference(text, references),
    dosage: findDosage(text),
    pillCount: findPillCount(text),
    firstLine,
  };
}
