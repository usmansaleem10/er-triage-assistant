import type { ModeDefinition } from '../modes/types';
import type { ModelProvider } from '../provider';
import { deidentify } from '../safety/deidentify';
import type { Violation } from '../safety/output-filter';
import { checkOutput, checkOutputs } from '../safety/output-filter';
import { looksLikePublicSelfReport, PUBLIC_EMERGENCY_GUIDANCE } from '../safety/public-guard';
import type { SlotId, TriageCase } from './case';
import { markUnavailable, setSlot } from './case';
import { formatSlotValue } from './format';
import type { TriageModelOutput } from './model-output';
import { mergeExtraction, toModelAcuity, TriageModelOutputSchema } from './model-output';
import { parseAnswer } from './parse';
import type { PlanState } from './plan';
import { planState } from './plan';
import type { EsiResolution } from './resolve';
import { resolveEsi } from './resolve';
import type { FiredRule } from './rules';
import { evaluateRules } from './rules';
import type { SlotDefinition } from './slots';
import { getSlot, TRIAGE_SLOTS } from './slots';

export interface TriageTurnInput {
  readonly mode: ModeDefinition;
  readonly case: TriageCase;
  /** The slot the last question asked about. */
  readonly pendingSlot: SlotId | null;
  readonly text: string;
  /** When set, the text corrects an earlier answer for this slot instead of answering the pending one. */
  readonly editSlot?: SlotId | null;
}

export interface CaseSnapshot {
  readonly case: TriageCase;
  readonly fired: readonly FiredRule[];
  readonly resolution: EsiResolution;
  readonly plan: PlanSummary;
}

export interface PlanSummary {
  readonly next: SlotId | null;
  readonly missing: readonly SlotId[];
  readonly complete: boolean;
  readonly progress: PlanState['progress'];
}

export type ModelStatus = 'ok' | 'fallback' | 'skipped';

export interface ModelReport {
  readonly provider: string;
  readonly status: ModelStatus;
  readonly attempts: number;
  readonly schemaFailures: number;
  /** Unsafe content caught by the output filter (never shown to the user). */
  readonly violations: readonly Violation[];
  readonly effect: EsiResolution['modelEffect'];
}

export interface TriageTurnResult extends CaseSnapshot {
  readonly kind: 'triage';
  readonly message: string;
  readonly guard: 'public-self-report' | null;
  /** Visible notes, e.g. that the model output was rejected and a rules-only result is shown. */
  readonly notes: readonly string[];
  readonly redactions: number;
  readonly model: ModelReport;
}

export interface TriagePipelineHooks {
  /** Called after the deterministic parse and rules, before the model is consulted. */
  readonly onPreModel?: (snapshot: CaseSnapshot) => void;
}

export const FALLBACK_NOTE =
  'The model response did not pass validation, so this turn shows the rules-only result.';

function slotsOf(mode: ModeDefinition): readonly SlotDefinition[] {
  return mode.slotPlan ?? TRIAGE_SLOTS;
}

/** Deterministic snapshot of a case: rules, plan and resolution without any model input. */
export function snapshot(
  mode: ModeDefinition,
  c: TriageCase,
  model: TriageModelOutput['acuity'] = null,
): CaseSnapshot {
  const plan = planState(c, slotsOf(mode));
  const fired = evaluateRules(c);
  const resolution = resolveEsi({ case: c, fired, complete: plan.complete, model: toModelAcuity(model) });
  return {
    case: c,
    fired,
    resolution,
    plan: {
      next: plan.next?.id ?? null,
      missing: plan.missing,
      complete: plan.complete,
      progress: plan.progress,
    },
  };
}

/** First assistant message for a new case. */
export function openingMessage(mode: ModeDefinition, c: TriageCase): string {
  const next = planState(c, slotsOf(mode)).next;
  return next ? `${mode.greeting} ${next.question}` : mode.greeting;
}

async function consultModel(
  provider: ModelProvider,
  mode: ModeDefinition,
  c: TriageCase,
  pendingSlot: SlotId | null,
  text: string,
): Promise<{
  output: TriageModelOutput | null;
  attempts: number;
  schemaFailures: number;
  violations: Violation[];
}> {
  const maxAttempts = 1 + mode.safetyPolicy.maxModelRetries;
  let correction: string | null = null;
  let schemaFailures = 0;
  const violations: Violation[] = [];
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let raw: unknown;
    try {
      raw = await provider.triageTurn({ mode, case: c, pendingSlot, text, attempt, correction });
    } catch {
      raw = undefined;
    }
    const parsed = TriageModelOutputSchema.safeParse(raw);
    if (!parsed.success) {
      schemaFailures += 1;
      correction =
        'The previous output did not match the JSON schema. Return only valid JSON matching the schema.';
      continue;
    }
    const texts = [parsed.data.note ?? '', ...(parsed.data.acuity?.reasons ?? [])];
    const safety = checkOutputs(texts, mode.safetyPolicy.forbiddenOutput);
    if (!safety.ok) {
      violations.push(...safety.violations);
      correction =
        'The previous output contained a diagnosis, medication, dose or treatment advice. Remove all of it and describe only the observed inputs.';
      continue;
    }
    return { output: parsed.data, attempts: attempt, schemaFailures, violations };
  }
  return { output: null, attempts: maxAttempts, schemaFailures, violations };
}

/**
 * One triage turn:
 * public-self-report guard → de-identification → deterministic parse → rules (before model)
 * → model (schema + safety filter, one retry) → merge → rules (after model) → ESI resolution → next question.
 */
export async function runTriageTurn(
  input: TriageTurnInput,
  provider: ModelProvider,
  hooks: TriagePipelineHooks = {},
): Promise<TriageTurnResult> {
  const { mode } = input;
  const policy = mode.safetyPolicy;
  const slots = slotsOf(mode);

  if (policy.publicSelfReportGuard && looksLikePublicSelfReport(input.text)) {
    return {
      kind: 'triage',
      ...snapshot(mode, input.case),
      message: PUBLIC_EMERGENCY_GUIDANCE,
      guard: 'public-self-report',
      notes: [],
      redactions: 0,
      model: {
        provider: provider.id,
        status: 'skipped',
        attempts: 0,
        schemaFailures: 0,
        violations: [],
        effect: 'none',
      },
    };
  }

  const clean = policy.deidentifyInput ? deidentify(input.text) : { text: input.text, count: 0 };
  const targetSlot = input.editSlot ?? input.pendingSlot;
  let c = input.case;
  let parseFailed = false;
  if (targetSlot) {
    const parsed = parseAnswer(targetSlot, clean.text);
    if (parsed.kind === 'value') c = setSlot(c, targetSlot, parsed.value);
    else if (parsed.kind === 'unavailable') c = markUnavailable(c, targetSlot);
    else parseFailed = true;
  }

  const before = snapshot(mode, c);
  hooks.onPreModel?.(before);

  const consulted = await consultModel(
    provider,
    mode,
    c,
    input.editSlot ? null : input.pendingSlot,
    clean.text,
  );
  const notes: string[] = [];
  if (clean.count > 0)
    notes.push(
      `${String(clean.count)} personal identifier${clean.count === 1 ? ' was' : 's were'} removed before processing.`,
    );
  if (consulted.output) c = mergeExtraction(c, consulted.output.extracted).case;
  else notes.push(FALLBACK_NOTE);

  const after = snapshot(mode, c, consulted.output?.acuity ?? null);
  const message = composeMessage({
    mode,
    slots,
    targetSlot,
    edited: Boolean(input.editSlot),
    parseFailed: parseFailed && targetSlot !== null && c[targetSlot] === undefined,
    note: consulted.output?.note ?? null,
    before: snapshot(mode, input.case),
    after,
  });

  return {
    kind: 'triage',
    ...after,
    message,
    guard: null,
    notes,
    redactions: clean.count,
    model: {
      provider: provider.id,
      status: consulted.output ? 'ok' : 'fallback',
      attempts: consulted.attempts,
      schemaFailures: consulted.schemaFailures,
      violations: consulted.violations,
      effect: after.resolution.modelEffect,
    },
  };
}

function composeMessage(input: {
  mode: ModeDefinition;
  slots: readonly SlotDefinition[];
  targetSlot: SlotId | null;
  edited: boolean;
  parseFailed: boolean;
  note: string | null;
  before: CaseSnapshot;
  after: CaseSnapshot;
}): string {
  const { after, before } = input;
  const parts: string[] = [];
  if (input.note) parts.push(input.note);
  if (input.parseFailed && input.targetSlot) {
    const slot = getSlot(input.targetSlot, input.slots);
    parts.push(`I couldn't read that. ${slot.hint}`);
  } else if (input.edited && input.targetSlot) {
    const slot = getSlot(input.targetSlot, input.slots);
    parts.push(
      `Updated ${slot.label} to ${formatSlotValue(after.case, input.targetSlot) ?? 'not available'}.`,
    );
  }
  if (after.resolution.immediate && !before.resolution.immediate) {
    parts.push(...after.resolution.reasons.slice(0, 1).map((r) => `Immediate attention: ${r.text}.`));
  }
  const next = after.plan.next ? getSlot(after.plan.next, input.slots) : null;
  if (input.parseFailed && input.targetSlot) {
    // The hint already re-asks the question.
  } else if (next) {
    parts.push(next.question);
  } else {
    // A complete plan always resolves to a level.
    parts.push(
      `I have enough for a proposal: ESI ${String(after.resolution.level)}. Review the reasons in the case panel, then confirm or override.`,
    );
  }
  const message = parts.join(' ');
  // Templated text is designed to pass the filter; if a model note slips through with forbidden
  // content, drop the note rather than show it.
  if (input.note && !checkOutput(message, input.mode.safetyPolicy.forbiddenOutput).ok) {
    return composeMessage({ ...input, note: null });
  }
  return message;
}
