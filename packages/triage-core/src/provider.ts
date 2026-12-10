import type { ModeDefinition } from './modes/types';
import type { SlotId, TriageCase } from './triage/case';

export interface TriageModelRequest {
  readonly mode: ModeDefinition;
  /** Case after the deterministic parse of this turn's answer. */
  readonly case: TriageCase;
  readonly pendingSlot: SlotId | null;
  /** De-identified clinician text. */
  readonly text: string;
  /** 1 for the first attempt, 2 for the retry. */
  readonly attempt: number;
  /** Why the previous attempt was rejected, for the retry prompt. */
  readonly correction: string | null;
}

export interface PatientIntentRequest {
  readonly mode: ModeDefinition;
  /** De-identified patient text. */
  readonly text: string;
  readonly reports: readonly {
    readonly id: string;
    readonly title: string;
    readonly keywords: readonly string[];
  }[];
  readonly attempt: number;
  readonly correction: string | null;
}

/**
 * A model provider returns raw, untrusted output. The pipeline validates it against a Zod schema
 * and the safety filter before anything is used.
 */
export interface ModelProvider {
  readonly id: string;
  readonly label: string;
  readonly kind: 'mock' | 'remote';
  triageTurn(request: TriageModelRequest): Promise<unknown>;
  patientIntent(request: PatientIntentRequest): Promise<unknown>;
}
