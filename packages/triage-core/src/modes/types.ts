import type { OutputCategory } from '../safety/output-filter';
import type { SlotDefinition } from '../triage/slots';

export type BuiltInModeId = 'triage' | 'voice-triage' | 'patient';
/** Built-in ids, or any custom id a host registers. */
export type ModeId = BuiltInModeId | (string & {});

export type Audience = 'staff' | 'public';
export type ModeEngine = 'triage' | 'patient';

export interface SafetyPolicy {
  /** Output categories the model (and every templated reply) may never contain. */
  readonly forbiddenOutput: readonly OutputCategory[];
  /** Strip obvious identifiers from user text before it reaches a model. */
  readonly deidentifyInput: boolean;
  /** Staff modes: answer a member of the public describing their own symptoms only with emergency guidance. */
  readonly publicSelfReportGuard: boolean;
  /** Public modes: answer emergency red-flag messages only with "call 112" guidance and stop the flow. */
  readonly redFlagInterception: boolean;
  /** How many times an invalid or unsafe model output is retried before falling back to deterministic logic. */
  readonly maxModelRetries: number;
  /** Plain-language summary for the UI and documentation. */
  readonly summary: readonly string[];
}

export interface ModeBanner {
  readonly text: string;
  readonly tone: 'warning' | 'info';
}

/**
 * A pluggable conversation mode. Modes share the core engine and differ in prompt, plan,
 * allowed intents and safety policy.
 */
export interface ModeDefinition {
  readonly id: ModeId;
  readonly label: string;
  readonly audience: Audience;
  readonly description: string;
  readonly engine: ModeEngine;
  readonly banner: ModeBanner;
  readonly greeting: string;
  readonly systemPrompt: string;
  /** Slot plan for the triage engine. Null for engines that do not fill slots. */
  readonly slotPlan: readonly SlotDefinition[] | null;
  /** Intents this mode will act on. Anything else is answered as out of scope. */
  readonly allowedIntents: readonly string[];
  readonly safetyPolicy: SafetyPolicy;
  readonly input: { readonly voice: boolean };
}

/** The serialisable subset of a mode that a client needs. */
export type ModeSummary = Omit<ModeDefinition, 'systemPrompt' | 'slotPlan'>;

export function summarizeMode(mode: ModeDefinition): ModeSummary {
  const { systemPrompt: _prompt, slotPlan: _plan, ...rest } = mode;
  return rest;
}
