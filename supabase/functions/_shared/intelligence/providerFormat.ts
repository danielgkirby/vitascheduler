import { z } from 'zod';
import { ExtractionSchema, FactSchema, LabelDirectionsSchema, SCHEMA_VERSION, type OfficialSource } from './schema.ts';
export function extractionFormat(source: OfficialSource) {
  const paragraphs = source.sections.flatMap((section) => section.text.split(/\n\n+/).map((text) => text.trim()).filter(Boolean).map((text) => ({ sectionId: section.id, title: section.title, text })));
  if (!paragraphs.length) throw new Error('Source has no paragraphs.');
  const entries = paragraphs.map((paragraph, index) => ({ id: `p${index}`, ...paragraph }));
  const byId = new Map(entries.map((paragraph) => [paragraph.id, paragraph]));
  const evidenceId = z.enum(entries.map((paragraph) => paragraph.id) as [string, ...string[]]);
  const general = source.scope === 'general';
  const fact = general
    ? z.object({ kind: z.enum(['purpose', 'warning']), evidenceId }).strict()
    : FactSchema.omit({ text: true, evidence: true }).extend({ evidenceId });
  // Compact transport only. Full quotes/text are reconstructed server-side and independently validated.
  const schema = z.object({
    schemaVersion: z.literal(SCHEMA_VERSION), confidence: z.enum(['supported', 'insufficient_evidence']),
    facts: z.array(fact).max(60),
    directions: general ? z.null() : LabelDirectionsSchema.omit({ evidence: true }).extend({ evidenceId }).nullable(),
  }).strict();
  return {
    paragraphs: entries,
    jsonSchema: z.toJSONSchema(schema),
    hydrate(input: unknown) {
      const parsed = schema.parse(input);
      const evidence = (id: string) => { const paragraph = byId.get(id)!; return { sectionId: paragraph.sectionId, quote: paragraph.text }; };
      return ExtractionSchema.parse({ schemaVersion: parsed.schemaVersion, confidence: parsed.confidence,
        facts: parsed.facts.map(({ evidenceId: id, ...fact }) => {
          const proof = evidence(id);
          return { strength: 'information', value: 'explicit', relation: null, minMinutes: null, maxMinutes: null,
            target: null, targetKind: null, importance: 'unspecified', ...fact, text: proof.quote, evidence: proof };
        }),
        directions: parsed.directions ? { dose: parsed.directions.dose, perDay: parsed.directions.perDay, evidence: evidence(parsed.directions.evidenceId) } : null,
      });
    },
  };
}
