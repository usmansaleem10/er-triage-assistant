import type { ModelProvider, PatientIntentRequest, TriageModelRequest } from '@usmansaleem10/triage-core';
import { PatientIntentSchema, toStrictJsonSchema, TriageModelOutputSchema } from '@usmansaleem10/triage-core';
import OpenAI from 'openai';

export interface OpenAIProviderOptions {
  readonly apiKey: string;
  /** Any current model that supports structured outputs. */
  readonly model: string;
  readonly baseURL?: string;
  readonly timeoutMs?: number;
  /** Inject a client (tests, proxies). */
  readonly client?: Pick<OpenAI, 'responses'>;
}

const TRIAGE_SCHEMA = toStrictJsonSchema(TriageModelOutputSchema);
const PATIENT_SCHEMA = toStrictJsonSchema(PatientIntentSchema);

function triageInput(req: TriageModelRequest): string {
  return JSON.stringify({
    case: req.case,
    lastQuestionSlot: req.pendingSlot,
    clinicianText: req.text,
    ...(req.correction ? { correction: req.correction } : {}),
  });
}

function patientInput(req: PatientIntentRequest): string {
  return JSON.stringify({
    message: req.text,
    reports: req.reports.map(({ id, title }) => ({ id, title })),
    ...(req.correction ? { correction: req.correction } : {}),
  });
}

/**
 * OpenAI provider using the Responses API with strict JSON schema output derived from the Zod schemas.
 * The raw parsed JSON is returned untrusted: the core pipeline validates it again and runs the safety filter.
 * Responses are not stored on the provider side (`store: false`).
 */
export function createOpenAIProvider(options: OpenAIProviderOptions): ModelProvider {
  const client =
    options.client ??
    new OpenAI({
      apiKey: options.apiKey,
      timeout: options.timeoutMs ?? 20_000,
      maxRetries: 1,
      ...(options.baseURL ? { baseURL: options.baseURL } : {}),
    });

  const call = async (
    instructions: string,
    input: string,
    name: string,
    schema: Record<string, unknown>,
  ): Promise<unknown> => {
    const response = await client.responses.create({
      model: options.model,
      instructions,
      input,
      store: false,
      text: { format: { type: 'json_schema', name, schema, strict: true } },
    });
    try {
      return JSON.parse(response.output_text) as unknown;
    } catch {
      return undefined;
    }
  };

  return {
    id: 'openai',
    label: `OpenAI (${options.model})`,
    kind: 'remote',
    triageTurn: (req) => call(req.mode.systemPrompt, triageInput(req), 'triage_turn', TRIAGE_SCHEMA),
    patientIntent: (req) => call(req.mode.systemPrompt, patientInput(req), 'patient_intent', PATIENT_SCHEMA),
  };
}
