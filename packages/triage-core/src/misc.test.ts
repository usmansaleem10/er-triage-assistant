import { describe, expect, it } from 'vitest';
import { toStrictJsonSchema } from './json-schema';
import { createMockProvider, MOCK_JUDGEMENT_CUES } from './mock-provider';
import { TRIAGE_MODE } from './modes/registry';
import { PatientIntentSchema } from './patient/intents';
import { TurnRequestSchema } from './protocol';
import { checkOutput } from './safety/output-filter';
import { createScriptedProvider } from './testing';
import { chunkText } from './text';
import { emptyCase } from './triage/case';
import { TriageModelOutputSchema } from './triage/model-output';

describe('toStrictJsonSchema', () => {
  it('closes objects and requires every key', () => {
    const schema = toStrictJsonSchema(TriageModelOutputSchema) as {
      additionalProperties: boolean;
      required: string[];
      properties: Record<string, { additionalProperties?: boolean }>;
    };
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(['extracted', 'acuity', 'note']);
    expect(schema.properties.extracted?.additionalProperties).toBe(false);
    expect(JSON.stringify(schema)).not.toContain('$schema');
    expect(toStrictJsonSchema(PatientIntentSchema)).toMatchObject({
      required: ['intent', 'reportId', 'careQuery'],
    });
  });
});

describe('mock provider', () => {
  const mock = createMockProvider();
  const req = { mode: TRIAGE_MODE, case: emptyCase(), attempt: 1, correction: null };

  it('raises acuity for scripted high-risk cues with safe reasons', async () => {
    const out = TriageModelOutputSchema.parse(
      await mock.triageTurn({ ...req, pendingSlot: 'chiefComplaint', text: 'Worst headache of her life' }),
    );
    expect(out.acuity?.esi).toBe(2);
    for (const cue of MOCK_JUDGEMENT_CUES)
      expect(checkOutput(cue.reason, TRIAGE_MODE.safetyPolicy.forbiddenOutput).ok).toBe(true);
  });

  it('returns no acuity and no note for ordinary answers', async () => {
    expect(await mock.triageTurn({ ...req, pendingSlot: 'spo2', text: '97' })).toMatchObject({
      acuity: null,
      note: null,
    });
    expect(
      await mock.triageTurn({ ...req, pendingSlot: 'chiefComplaint', text: 'Sore throat' }),
    ).toMatchObject({ note: null });
  });

  it('classifies patient intents deterministically', async () => {
    expect(
      await mock.patientIntent({
        mode: TRIAGE_MODE,
        text: 'open lipid',
        reports: [{ id: 'r', title: 'Lipid panel', keywords: ['lipid'] }],
        attempt: 1,
        correction: null,
      }),
    ).toEqual({
      intent: 'open-report',
      reportId: 'r',
      careQuery: null,
    });
  });
});

describe('scripted provider', () => {
  it('replays responses, repeating the last, and supports functions', async () => {
    const p = createScriptedProvider({ triage: [1, (r: { text: string }) => r.text] });
    const base = { mode: TRIAGE_MODE, case: emptyCase(), pendingSlot: null, attempt: 1, correction: null };
    expect(await p.triageTurn({ ...base, text: 'a' })).toBe(1);
    expect(await p.triageTurn({ ...base, text: 'b' })).toBe('b');
    expect(await p.triageTurn({ ...base, text: 'c' })).toBe('c');
    expect(
      await createScriptedProvider({}).patientIntent({
        mode: TRIAGE_MODE,
        text: '',
        reports: [],
        attempt: 1,
        correction: null,
      }),
    ).toBeUndefined();
    expect(p.kind).toBe('remote');
  });
});

describe('protocol and text', () => {
  it('validates turn requests', () => {
    expect(
      TurnRequestSchema.safeParse({
        engine: 'triage',
        mode: 'triage',
        case: {},
        pendingSlot: 'spo2',
        text: '90',
      }).success,
    ).toBe(true);
    expect(
      TurnRequestSchema.safeParse({
        engine: 'triage',
        mode: 'triage',
        case: {},
        pendingSlot: 'spo2',
        text: '',
      }).success,
    ).toBe(false);
    expect(
      TurnRequestSchema.parse({ engine: 'patient', mode: 'patient', patientId: 'p', text: 'hi' }),
    ).toMatchObject({ context: {} });
  });

  it('chunks text for streaming without losing characters', () => {
    const text = 'Is the patient  breathing normally?';
    expect(chunkText(text).join('')).toBe(text);
    expect(chunkText('')).toEqual([]);
    expect(chunkText('  x')).toEqual(['  ', 'x']);
  });
});
