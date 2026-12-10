import { z } from 'zod';

/** Emergency Severity Index level. 1 is the most urgent, 5 the least. */
export const EsiLevelSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);
export type EsiLevel = z.infer<typeof EsiLevelSchema>;

export const ESI_LEVELS: readonly EsiLevel[] = [1, 2, 3, 4, 5];

export const BreathingSchema = z.enum(['normal', 'increased-effort', 'severe-distress', 'not-breathing']);
export type Breathing = z.infer<typeof BreathingSchema>;

/** AVPU scale: Alert, responds to Voice, responds to Pain, Unresponsive. */
export const ResponsivenessSchema = z.enum(['alert', 'voice', 'pain', 'unresponsive']);
export type Responsiveness = z.infer<typeof ResponsivenessSchema>;

export const ResourcesSchema = z.enum(['none', 'one', 'many']);
export type Resources = z.infer<typeof ResourcesSchema>;

export const SLOT_IDS = [
  'chiefComplaint',
  'ageYears',
  'breathing',
  'responsiveness',
  'gcs',
  'severeBleeding',
  'chestPain',
  'neuroDeficit',
  'spo2',
  'heartRate',
  'respRate',
  'systolicBp',
  'temperatureC',
  'painScore',
  'expectedResources',
] as const;
export const SlotIdSchema = z.enum(SLOT_IDS);
export type SlotId = z.infer<typeof SlotIdSchema>;

/** Value schemas, one per slot. Ranges reject physiologically impossible input, not abnormal input. */
export const SlotValueSchemas = {
  chiefComplaint: z.string().trim().min(2).max(200),
  ageYears: z.number().min(0).max(120),
  breathing: BreathingSchema,
  responsiveness: ResponsivenessSchema,
  gcs: z.number().int().min(3).max(15),
  severeBleeding: z.boolean(),
  chestPain: z.boolean(),
  neuroDeficit: z.boolean(),
  spo2: z.number().min(30).max(100),
  heartRate: z.number().min(10).max(300),
  respRate: z.number().min(0).max(100),
  systolicBp: z.number().min(30).max(300),
  temperatureC: z.number().min(25).max(45),
  painScore: z.number().int().min(0).max(10),
  expectedResources: ResourcesSchema,
} as const satisfies Record<SlotId, z.ZodType>;

export type SlotValues = { [K in SlotId]: z.infer<(typeof SlotValueSchemas)[K]> };

export const TriageCaseSchema = z
  .object({
    chiefComplaint: SlotValueSchemas.chiefComplaint.optional(),
    ageYears: SlotValueSchemas.ageYears.optional(),
    breathing: SlotValueSchemas.breathing.optional(),
    responsiveness: SlotValueSchemas.responsiveness.optional(),
    gcs: SlotValueSchemas.gcs.optional(),
    severeBleeding: SlotValueSchemas.severeBleeding.optional(),
    chestPain: SlotValueSchemas.chestPain.optional(),
    neuroDeficit: SlotValueSchemas.neuroDeficit.optional(),
    spo2: SlotValueSchemas.spo2.optional(),
    heartRate: SlotValueSchemas.heartRate.optional(),
    respRate: SlotValueSchemas.respRate.optional(),
    systolicBp: SlotValueSchemas.systolicBp.optional(),
    temperatureC: SlotValueSchemas.temperatureC.optional(),
    painScore: SlotValueSchemas.painScore.optional(),
    expectedResources: SlotValueSchemas.expectedResources.optional(),
    /** Slots the clinician explicitly marked as not available (for example "not measured"). */
    unavailable: z.array(SlotIdSchema).default([]),
  })
  .strict();

export type TriageCase = z.output<typeof TriageCaseSchema>;

export function emptyCase(): TriageCase {
  return { unavailable: [] };
}

export function isFilled(c: TriageCase, slot: SlotId): boolean {
  return c[slot] !== undefined;
}

export function isResolved(c: TriageCase, slot: SlotId): boolean {
  return isFilled(c, slot) || c.unavailable.includes(slot);
}

/** Returns a copy with `slot` set to `value` and removed from `unavailable`. */
export function setSlot<K extends SlotId>(c: TriageCase, slot: K, value: SlotValues[K]): TriageCase {
  return {
    ...c,
    [slot]: value,
    unavailable: c.unavailable.filter((s) => s !== slot),
  };
}

/** Returns a copy with `slot` cleared and recorded as not available. */
export function markUnavailable(c: TriageCase, slot: SlotId): TriageCase {
  const rest = Object.fromEntries(Object.entries(c).filter(([key]) => key !== slot)) as TriageCase;
  return { ...rest, unavailable: [...c.unavailable.filter((s) => s !== slot), slot] };
}

/** Validates a single slot value. Returns the parsed value or undefined. */
export function validateSlotValue<K extends SlotId>(slot: K, value: unknown): SlotValues[K] | undefined {
  const result = SlotValueSchemas[slot].safeParse(value);
  return result.success ? (result.data as SlotValues[K]) : undefined;
}
