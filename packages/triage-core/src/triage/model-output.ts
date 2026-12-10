import { z } from 'zod';
import type { EsiLevel, SlotId, TriageCase } from './case';
import { BreathingSchema, ResourcesSchema, ResponsivenessSchema, SLOT_IDS, validateSlotValue } from './case';
import type { ModelAcuity } from './resolve';

/** Structured output the model must return on every triage turn. All fields are required (nullable) for strict JSON schema mode. */
export const TriageModelOutputSchema = z
  .object({
    extracted: z
      .object({
        chiefComplaint: z.string().max(200).nullable(),
        ageYears: z.number().nullable(),
        breathing: BreathingSchema.nullable(),
        responsiveness: ResponsivenessSchema.nullable(),
        gcs: z.number().nullable(),
        severeBleeding: z.boolean().nullable(),
        chestPain: z.boolean().nullable(),
        neuroDeficit: z.boolean().nullable(),
        spo2: z.number().nullable(),
        heartRate: z.number().nullable(),
        respRate: z.number().nullable(),
        systolicBp: z.number().nullable(),
        temperatureC: z.number().nullable(),
        painScore: z.number().nullable(),
        expectedResources: ResourcesSchema.nullable(),
      })
      .strict(),
    acuity: z
      .object({
        esi: z.number().int().min(1).max(5),
        reasons: z.array(z.string().max(200)).max(4),
      })
      .strict()
      .nullable(),
    note: z.string().max(240).nullable(),
  })
  .strict();

export type TriageModelOutput = z.infer<typeof TriageModelOutputSchema>;

export function emptyExtraction(): TriageModelOutput['extracted'] {
  return Object.fromEntries(SLOT_IDS.map((id) => [id, null])) as TriageModelOutput['extracted'];
}

/**
 * Merges model extraction into the case. The model only fills empty slots: it never overwrites
 * a value the clinician entered. Values failing slot validation are dropped.
 */
export function mergeExtraction(
  c: TriageCase,
  extracted: TriageModelOutput['extracted'],
): { case: TriageCase; filled: SlotId[] } {
  let next: TriageCase = c;
  const filled: SlotId[] = [];
  for (const slot of SLOT_IDS) {
    const raw = extracted[slot];
    if (raw === null || next[slot] !== undefined) continue;
    const value = validateSlotValue(slot, raw);
    if (value === undefined) continue;
    next = { ...next, [slot]: value, unavailable: next.unavailable.filter((s) => s !== slot) };
    filled.push(slot);
  }
  return { case: next, filled };
}

export function toModelAcuity(acuity: TriageModelOutput['acuity']): ModelAcuity | null {
  if (!acuity) return null;
  return { esi: acuity.esi as EsiLevel, reasons: acuity.reasons };
}
