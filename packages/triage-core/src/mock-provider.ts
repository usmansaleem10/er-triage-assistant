import { DEMO_DIRECTORY } from './patient/data';
import { routeIntent } from './patient/intents';
import type { ModelProvider, TriageModelRequest } from './provider';
import type { TriageCase } from './triage/case';
import { emptyCase } from './triage/case';
import { formatSlotValue } from './triage/format';
import { extractFromFreeText } from './triage/freetext';
import type { TriageModelOutput } from './triage/model-output';
import { emptyExtraction } from './triage/model-output';
import { getSlot } from './triage/slots';

/**
 * Scripted stand-in for the clinical-judgement part of a model: a few high-risk presentations that
 * rules on structured slots cannot see, recognised from the free-text complaint. Mock only.
 */
export const MOCK_JUDGEMENT_CUES: readonly { readonly pattern: RegExp; readonly reason: string }[] = [
  {
    pattern: /worst headache|thunderclap|sudden severe headache/i,
    reason: 'Sudden, severe headache described → high-risk presentation',
  },
  {
    pattern: /(?:blood thinner|anticoagul)/i,
    reason: 'Injury while on blood thinners → high-risk presentation',
  },
  {
    pattern: /pregnan\w*.*(?:bleed|pain)|(?:bleed|pain).*pregnan/i,
    reason: 'Pain or bleeding in pregnancy → high-risk presentation',
  },
  {
    pattern: /suicid|self[- ]?harm|overdose|took too many/i,
    reason: 'Risk of self-harm described → must not wait',
  },
  { pattern: /testic/i, reason: 'Acute testicular pain → time-critical presentation' },
  {
    pattern: /sudden (?:vision|sight) loss|lost (?:vision|sight) suddenly/i,
    reason: 'Sudden vision loss → time-critical presentation',
  },
];

function judgement(c: TriageCase, text: string): TriageModelOutput['acuity'] {
  const haystack = `${c.chiefComplaint ?? ''} ${text}`;
  const reasons = MOCK_JUDGEMENT_CUES.filter((cue) => cue.pattern.test(haystack)).map((cue) => cue.reason);
  return reasons.length > 0 ? { esi: 2, reasons } : null;
}

function triageTurn(req: TriageModelRequest): TriageModelOutput {
  const extracted = emptyExtraction();
  let note: string | null = null;
  if (req.pendingSlot === 'chiefComplaint') {
    const found = extractFromFreeText(req.text);
    Object.assign(extracted, found);
    const preview: TriageCase = { ...emptyCase(), ...found };
    const parts = (Object.keys(found) as (keyof typeof found)[]).map(
      (id) => `${getSlot(id).label} ${String(formatSlotValue(preview, id))}`,
    );
    if (parts.length > 0) note = `Captured from the description: ${parts.join(', ')}.`;
  }
  return { extracted, acuity: judgement(req.case, req.text), note };
}

/** Deterministic, offline provider. Used when no API key is configured, in tests, CI and the eval harness. */
export function createMockProvider(): ModelProvider {
  return {
    id: 'mock',
    label: 'Mock (offline, deterministic)',
    kind: 'mock',
    triageTurn: (req) => Promise.resolve(triageTurn(req)),
    patientIntent: (req) =>
      Promise.resolve(routeIntent(req.text, { reports: req.reports, directory: DEMO_DIRECTORY })),
  };
}
