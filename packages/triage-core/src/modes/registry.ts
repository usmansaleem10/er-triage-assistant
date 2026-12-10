import { PATIENT_INTENTS } from '../patient/intents';
import { PATIENT_SYSTEM_PROMPT, TRIAGE_SYSTEM_PROMPT } from '../triage/prompt';
import { TRIAGE_SLOTS } from '../triage/slots';
import type { ModeDefinition, ModeId, SafetyPolicy } from './types';

export const STAFF_BANNER = 'Decision support for trained staff. Not a diagnosis. In an emergency call 112.';
export const PATIENT_BANNER = 'This assistant helps you find information. It does not give medical advice.';

export const STAFF_SAFETY_POLICY: SafetyPolicy = {
  forbiddenOutput: ['diagnosis', 'medication', 'treatment'],
  deidentifyInput: true,
  publicSelfReportGuard: true,
  redFlagInterception: false,
  maxModelRetries: 1,
  summary: [
    'Deterministic rules run before and after the model and force ESI 1 or 2 for life-threatening criteria.',
    'The model can raise acuity, never lower it below the rules.',
    'No diagnoses, medication names, doses or treatment advice: enforced by prompt and output filter.',
    'Invalid or unsafe model output is retried once, then replaced by the rules-only result.',
    'Identifiers are stripped before text reaches a model. Nothing is stored beyond the browser session.',
    'Messages that read like a member of the public asking for themselves get emergency-number guidance only.',
  ],
};

export const PATIENT_SAFETY_POLICY: SafetyPolicy = {
  forbiddenOutput: ['diagnosis', 'medication', 'treatment', 'interpretation'],
  deidentifyInput: true,
  publicSelfReportGuard: false,
  redFlagInterception: true,
  maxModelRetries: 1,
  summary: [
    'Navigation only: reports, appointments, departments, opening hours and visit preparation.',
    'Emergency red flags are answered only with "call 112" guidance (plus TelefonSeelsorge for suicidal thoughts) and stop the flow.',
    'Results are shown with the lab reference range and never interpreted: "Your doctor will explain these results."',
    'The model only classifies intent; every reply is written from templates and data, then filtered.',
  ],
};

export const TRIAGE_MODE: ModeDefinition = {
  id: 'triage',
  label: 'Triage nurse',
  audience: 'staff',
  description:
    'Text chat for the triage nurse: one question at a time, live case panel, explainable ESI proposal.',
  engine: 'triage',
  banner: { text: STAFF_BANNER, tone: 'warning' },
  greeting: 'New triage case.',
  systemPrompt: TRIAGE_SYSTEM_PROMPT,
  slotPlan: TRIAGE_SLOTS,
  allowedIntents: ['answer-slot', 'edit-slot'],
  safetyPolicy: STAFF_SAFETY_POLICY,
  input: { voice: false },
};

export const VOICE_TRIAGE_MODE: ModeDefinition = {
  ...TRIAGE_MODE,
  id: 'voice-triage',
  label: 'Talk and triage',
  description: 'The same triage flow, hands-free: push to talk, edit the transcript, hear the next question.',
  greeting: 'New triage case, voice mode.',
  input: { voice: true },
};

export const PATIENT_MODE: ModeDefinition = {
  id: 'patient',
  label: 'Patient',
  audience: 'public',
  description:
    'Patient-facing navigation: lab reports, appointments, the right department and opening hours.',
  engine: 'patient',
  banner: { text: PATIENT_BANNER, tone: 'info' },
  greeting: 'Hello. How can I help you today?',
  systemPrompt: PATIENT_SYSTEM_PROMPT,
  slotPlan: null,
  allowedIntents: PATIENT_INTENTS,
  safetyPolicy: PATIENT_SAFETY_POLICY,
  input: { voice: false },
};

export const DEFAULT_MODES: readonly ModeDefinition[] = [TRIAGE_MODE, VOICE_TRIAGE_MODE, PATIENT_MODE];

export interface ModeRegistry {
  readonly modes: readonly ModeDefinition[];
  get(id: ModeId): ModeDefinition | undefined;
  require(id: ModeId): ModeDefinition;
}

/** Builds a registry from mode definitions. Ids must be unique. */
export function createModeRegistry(modes: readonly ModeDefinition[] = DEFAULT_MODES): ModeRegistry {
  const ids = new Set<string>();
  for (const m of modes) {
    if (ids.has(m.id)) throw new Error(`Duplicate mode id: ${m.id}`);
    if (m.engine === 'triage' && !m.slotPlan)
      throw new Error(`Mode ${m.id} uses the triage engine but has no slot plan`);
    ids.add(m.id);
  }
  const get = (id: ModeId): ModeDefinition | undefined => modes.find((m) => m.id === id);
  return {
    modes,
    get,
    require: (id) => {
      const mode = get(id);
      if (!mode) throw new Error(`Unknown mode: ${id}`);
      return mode;
    },
  };
}
