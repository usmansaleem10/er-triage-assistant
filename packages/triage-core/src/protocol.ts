import { z } from 'zod';
import type { ModeSummary } from './modes/types';
import type { PatientRecord } from './patient/data';
import type { PatientTurnResult } from './patient/pipeline';
import { SlotIdSchema, TriageCaseSchema } from './triage/case';
import type { CaseSnapshot, TriageTurnResult } from './triage/pipeline';

export const MAX_INPUT_LENGTH = 2000;

const Text = z.string().trim().min(1).max(MAX_INPUT_LENGTH);

export const TriageTurnRequestSchema = z
  .object({
    engine: z.literal('triage'),
    mode: z.string().min(1).max(40),
    case: TriageCaseSchema,
    pendingSlot: SlotIdSchema.nullable(),
    editSlot: SlotIdSchema.nullable().optional(),
    text: Text,
  })
  .strict();

export const PatientTurnRequestSchema = z
  .object({
    engine: z.literal('patient'),
    mode: z.string().min(1).max(40),
    patientId: z.string().min(1).max(40),
    context: z
      .object({ departmentId: z.string().max(40).optional() })
      .strict()
      .default({}),
    text: Text,
  })
  .strict();

export const TurnRequestSchema = z.discriminatedUnion('engine', [
  TriageTurnRequestSchema,
  PatientTurnRequestSchema,
]);
export type TurnRequest = z.input<typeof TurnRequestSchema>;
export type TriageTurnRequest = z.input<typeof TriageTurnRequestSchema>;
export type PatientTurnRequest = z.input<typeof PatientTurnRequestSchema>;

export const SignInRequestSchema = z.object({ patientId: z.string().min(1).max(40) }).strict();

export type TurnResult = TriageTurnResult | PatientTurnResult;

/** Server-sent events emitted by the turn endpoint, in order: pre? → token* → result → done. */
export type TurnEvent =
  | { readonly type: 'pre'; readonly data: CaseSnapshot }
  | { readonly type: 'token'; readonly data: { readonly text: string } }
  | { readonly type: 'result'; readonly data: TurnResult }
  | { readonly type: 'error'; readonly data: { readonly message: string } }
  | { readonly type: 'done'; readonly data: Record<string, never> };

export interface ServerInfo {
  readonly provider: { readonly id: string; readonly label: string; readonly kind: 'mock' | 'remote' };
  readonly model: string | null;
  readonly modes: readonly ModeSummary[];
}

export interface SignInResponse {
  readonly patient: PatientRecord;
}
