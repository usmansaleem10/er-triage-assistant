import { z } from 'zod';
import { EsiLevelSchema } from './case';

export const OVERRIDE_REASON_MIN = 10;

export const ClinicianDecisionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('confirmed'), level: EsiLevelSchema, at: z.string() }),
  z.object({
    kind: z.literal('overridden'),
    level: EsiLevelSchema,
    previousLevel: EsiLevelSchema,
    reason: z.string().trim().min(OVERRIDE_REASON_MIN).max(500),
    at: z.string(),
  }),
]);
export type ClinicianDecision = z.infer<typeof ClinicianDecisionSchema>;

export type OverrideError = 'reason-required' | 'reason-too-short' | 'same-level';

/** Validates an override before it is recorded. An override always needs a written reason. */
export function validateOverride(input: {
  level: number;
  previousLevel: number;
  reason: string;
}): OverrideError | null {
  const reason = input.reason.trim();
  if (reason.length === 0) return 'reason-required';
  if (reason.length < OVERRIDE_REASON_MIN) return 'reason-too-short';
  if (input.level === input.previousLevel) return 'same-level';
  return null;
}
