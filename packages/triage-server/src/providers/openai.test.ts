import { emptyCase, emptyExtraction, PATIENT_MODE, TRIAGE_MODE } from '@usmansaleem10/triage-core';
import { describe, expect, it, vi } from 'vitest';
import { providerFromEnv } from '../env';
import { createOpenAIProvider } from './openai';

function fakeClient(outputText: string) {
  const create = vi.fn().mockResolvedValue({ output_text: outputText });
  return { client: { responses: { create } } as never, create };
}

describe('OpenAI provider', () => {
  it('requests strict JSON schema output, does not store responses, and parses the result', async () => {
    const body = { extracted: emptyExtraction(), acuity: null, note: 'Noted.' };
    const { client, create } = fakeClient(JSON.stringify(body));
    const provider = createOpenAIProvider({ apiKey: 'k', model: 'test-model', client });
    const out = await provider.triageTurn({
      mode: TRIAGE_MODE,
      case: emptyCase(),
      pendingSlot: 'spo2',
      text: '88',
      attempt: 2,
      correction: 'fix it',
    });
    expect(out).toEqual(body);
    const args = create.mock.calls[0]?.[0] as Record<string, unknown> & {
      text: { format: Record<string, unknown> };
      input: string;
    };
    expect(args.model).toBe('test-model');
    expect(args.store).toBe(false);
    expect(args.instructions).toBe(TRIAGE_MODE.systemPrompt);
    expect(args.text.format).toMatchObject({ type: 'json_schema', name: 'triage_turn', strict: true });
    expect(JSON.parse(args.input)).toMatchObject({
      clinicianText: '88',
      lastQuestionSlot: 'spo2',
      correction: 'fix it',
    });
    expect(provider.kind).toBe('remote');
  });

  it('returns undefined for non-JSON output, and classifies patient intents', async () => {
    const bad = createOpenAIProvider({ apiKey: 'k', model: 'm', client: fakeClient('oops').client });
    expect(
      await bad.patientIntent({ mode: PATIENT_MODE, text: 'hi', reports: [], attempt: 1, correction: null }),
    ).toBeUndefined();
    const { client, create } = fakeClient('{"intent":"greeting","reportId":null,"careQuery":null}');
    const good = createOpenAIProvider({ apiKey: 'k', model: 'm', client });
    expect(
      await good.patientIntent({
        mode: PATIENT_MODE,
        text: 'hi',
        reports: [{ id: 'r', title: 'T', keywords: ['x'] }],
        attempt: 1,
        correction: null,
      }),
    ).toMatchObject({ intent: 'greeting' });
    const input = JSON.parse((create.mock.calls[0]?.[0] as { input: string }).input) as Record<
      string,
      unknown
    >;
    expect(input).toEqual({ message: 'hi', reports: [{ id: 'r', title: 'T' }] });
  });

  it('builds a real client when none is injected', () => {
    expect(createOpenAIProvider({ apiKey: 'k', model: 'm', baseURL: 'http://localhost:1' }).label).toBe(
      'OpenAI (m)',
    );
    expect(createOpenAIProvider({ apiKey: 'k', model: 'm' }).id).toBe('openai');
  });
});

describe('providerFromEnv', () => {
  it('uses the mock provider without a key and OpenAI with one', () => {
    expect(providerFromEnv({})).toMatchObject({ provider: { id: 'mock' }, model: null });
    expect(providerFromEnv({ OPENAI_API_KEY: '  ' }).provider.id).toBe('mock');
    expect(providerFromEnv({ OPENAI_API_KEY: 'sk-test' })).toMatchObject({
      provider: { id: 'openai' },
      model: 'gpt-4.1-mini',
    });
    expect(providerFromEnv({ OPENAI_API_KEY: 'sk-test', OPENAI_MODEL: 'other' }).model).toBe('other');
  });
});
