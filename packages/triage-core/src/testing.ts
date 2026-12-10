import type { ModelProvider, PatientIntentRequest, TriageModelRequest } from './provider';

/**
 * Builds a provider from scripted responses, for tests and evaluation of failure paths.
 * Each call takes the next response; a function response is called with the request.
 */
export function createScriptedProvider(script: {
  /** Raw outputs, Error instances (rejected) or functions of the request. */
  readonly triage?: readonly unknown[];
  readonly patient?: readonly unknown[];
  readonly kind?: 'mock' | 'remote';
}): ModelProvider & { readonly calls: { triage: TriageModelRequest[]; patient: PatientIntentRequest[] } } {
  const calls = { triage: [] as TriageModelRequest[], patient: [] as PatientIntentRequest[] };
  let t = 0;
  let p = 0;
  const take = (list: readonly unknown[] | undefined, index: number, req: unknown): Promise<unknown> => {
    const item = list?.[Math.min(index, list.length - 1)];
    if (item instanceof Error) return Promise.reject(item);
    return Promise.resolve(typeof item === 'function' ? (item as (r: unknown) => unknown)(req) : item);
  };
  return {
    id: 'scripted',
    label: 'Scripted test provider',
    kind: script.kind ?? 'remote',
    calls,
    triageTurn: (req) => {
      calls.triage.push(req);
      return take(script.triage, t++, req);
    },
    patientIntent: (req) => {
      calls.patient.push(req);
      return take(script.patient, p++, req);
    },
  };
}
