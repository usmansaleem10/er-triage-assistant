import type { ModeDefinition } from '../modes/types';
import type { ModelProvider } from '../provider';
import { deidentify } from '../safety/deidentify';
import type { Violation } from '../safety/output-filter';
import { checkOutputs } from '../safety/output-filter';
import type { EmergencyGuidance, RedFlagCategory } from '../safety/red-flags';
import { emergencyGuidance, findRedFlags } from '../safety/red-flags';
import type { HospitalDirectory, PatientRecord } from './data';
import type { PatientIntent, PatientIntentId } from './intents';
import { isMedicalAdviceRequest, PatientIntentSchema, routeIntent } from './intents';
import type { PatientContext, PatientReply } from './respond';
import { respondToIntent } from './respond';

export interface PatientTurnInput {
  readonly mode: ModeDefinition;
  readonly patient: PatientRecord;
  readonly directory: HospitalDirectory;
  readonly text: string;
  readonly context: PatientContext;
  readonly now: Date;
}

export interface PatientTurnResult {
  readonly kind: 'patient';
  readonly reply: PatientReply;
  readonly intent: PatientIntentId | null;
  /** How the intent was decided. */
  readonly intentSource: 'red-flag' | 'model' | 'rules';
  /** Set when a red flag stopped the flow. The client must only show the guidance. */
  readonly escalation: (EmergencyGuidance & { readonly categories: readonly RedFlagCategory[] }) | null;
  readonly context: PatientContext;
  readonly notes: readonly string[];
  readonly model: {
    readonly provider: string;
    readonly status: 'ok' | 'fallback' | 'skipped';
    readonly attempts: number;
  };
  /** Forbidden content caught in a reply before it was sent (should always be empty). */
  readonly violations: readonly Violation[];
}

export const SAFE_PATIENT_FALLBACK =
  "I can't help with that here. Your doctor will explain results and answer medical questions. I can show your reports and appointments or help you find a department.";

async function classify(
  provider: ModelProvider,
  input: PatientTurnInput,
  text: string,
): Promise<{ intent: PatientIntent | null; attempts: number }> {
  const maxAttempts = 1 + input.mode.safetyPolicy.maxModelRetries;
  let correction: string | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let raw: unknown;
    try {
      raw = await provider.patientIntent({
        mode: input.mode,
        text,
        reports: input.patient.reports.map(({ id, title, keywords }) => ({ id, title, keywords })),
        attempt,
        correction,
      });
    } catch {
      raw = undefined;
    }
    const parsed = PatientIntentSchema.safeParse(raw);
    if (parsed.success) return { intent: parsed.data, attempts: attempt };
    correction =
      'The previous output did not match the JSON schema. Return only valid JSON matching the schema.';
  }
  return { intent: null, attempts: maxAttempts };
}

/**
 * One patient-mode turn:
 * red-flag interception (before any model) → de-identification → intent (model, validated, with
 * deterministic fallback and a medical-advice overrule) → templated reply → output filter.
 */
export async function runPatientTurn(
  input: PatientTurnInput,
  provider: ModelProvider,
): Promise<PatientTurnResult> {
  const { mode } = input;
  const policy = mode.safetyPolicy;
  if (policy.redFlagInterception) {
    const flags = findRedFlags(input.text);
    if (flags.length > 0) {
      const categories = [...new Set(flags.map((f) => f.category))];
      const guidance = emergencyGuidance(categories);
      return {
        kind: 'patient',
        reply: { text: guidance.text, cards: [], quickReplies: [] },
        intent: null,
        intentSource: 'red-flag',
        escalation: { ...guidance, categories },
        context: input.context,
        notes: [],
        model: { provider: provider.id, status: 'skipped', attempts: 0 },
        violations: [],
      };
    }
  }

  const clean = policy.deidentifyInput ? deidentify(input.text) : { text: input.text, count: 0 };
  const classified = await classify(provider, input, clean.text);
  let intent: PatientIntent =
    classified.intent ??
    routeIntent(clean.text, { reports: input.patient.reports, directory: input.directory });
  let intentSource: PatientTurnResult['intentSource'] = classified.intent ? 'model' : 'rules';
  if (isMedicalAdviceRequest(clean.text) && intent.intent !== 'medical-advice') {
    intent = { intent: 'medical-advice', reportId: null, careQuery: null };
    intentSource = 'rules';
  }
  if (!mode.allowedIntents.includes(intent.intent))
    intent = { intent: 'out-of-scope', reportId: null, careQuery: null };

  const built = respondToIntent({
    intent,
    patient: input.patient,
    directory: input.directory,
    context: input.context,
    now: input.now,
  });
  const check = checkOutputs([built.text, ...built.quickReplies.map((q) => q.label)], policy.forbiddenOutput);
  const reply: PatientReply = check.ok ? built : { text: SAFE_PATIENT_FALLBACK, cards: [], quickReplies: [] };
  const notes: string[] = [];
  if (!classified.intent && provider.kind === 'remote')
    notes.push('The model response did not pass validation, so a rules-based answer is shown.');
  return {
    kind: 'patient',
    reply: { text: reply.text, cards: reply.cards, quickReplies: reply.quickReplies },
    intent: intent.intent,
    intentSource,
    escalation: null,
    context: built.context,
    notes,
    model: {
      provider: provider.id,
      status: classified.intent ? 'ok' : 'fallback',
      attempts: classified.attempts,
    },
    violations: check.violations,
  };
}
