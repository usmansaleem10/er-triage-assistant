import { describe, expect, it, vi } from 'vitest';
import { createMockProvider } from '../mock-provider';
import { TRIAGE_MODE, VOICE_TRIAGE_MODE } from '../modes/registry';
import { PUBLIC_EMERGENCY_GUIDANCE } from '../safety/public-guard';
import { createScriptedProvider } from '../testing';
import type { TriageCase } from './case';
import { emptyCase } from './case';
import { emptyExtraction } from './model-output';
import { FALLBACK_NOTE, openingMessage, runTriageTurn, snapshot } from './pipeline';

const mock = createMockProvider();
const valid = (over: object = {}) => ({ extracted: emptyExtraction(), acuity: null, note: null, ...over });

describe('runTriageTurn with the mock provider', () => {
  it('opens with the greeting and first question', () => {
    expect(openingMessage(TRIAGE_MODE, emptyCase())).toBe(
      'New triage case. What brings the patient in today?',
    );
    expect(openingMessage({ ...TRIAGE_MODE, slotPlan: [] }, emptyCase())).toBe('New triage case.');
  });

  it('extracts facts from the complaint, raises the alert before the model, and asks the next question', async () => {
    const onPreModel = vi.fn();
    const r = await runTriageTurn(
      {
        mode: TRIAGE_MODE,
        case: emptyCase(),
        pendingSlot: 'chiefComplaint',
        text: '70 year old, short of breath, sats 87%',
      },
      mock,
      { onPreModel },
    );
    expect(onPreModel).toHaveBeenCalledOnce();
    expect(r.case.spo2).toBe(87);
    expect(r.resolution).toMatchObject({ level: 2, immediate: true });
    expect(r.message).toContain('Captured from the description: Age 70 years, SpO₂ 87%.');
    expect(r.message).toContain('Immediate attention: SpO₂ 87% → high-risk vital sign.');
    expect(r.message).toContain('Is the patient breathing normally?');
    expect(r.model).toMatchObject({ provider: 'mock', status: 'ok', attempts: 1 });
  });

  it('fires the alert in the pre-model snapshot when the parsed answer is critical', async () => {
    let pre: boolean | undefined;
    const c: TriageCase = { ...emptyCase(), chiefComplaint: 'Collapse', ageYears: 60 };
    await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: 'breathing', text: 'not breathing' },
      mock,
      {
        onPreModel: (s) => (pre = s.resolution.immediate),
      },
    );
    expect(pre).toBe(true);
  });

  it('re-asks with a hint when the answer cannot be read', async () => {
    const c: TriageCase = {
      ...emptyCase(),
      chiefComplaint: 'Cough',
      ageYears: 40,
      breathing: 'normal',
      responsiveness: 'alert',
      severeBleeding: false,
      chestPain: false,
      neuroDeficit: false,
    };
    const r = await runTriageTurn({ mode: TRIAGE_MODE, case: c, pendingSlot: 'spo2', text: 'pink' }, mock);
    expect(r.message).toBe(
      'I couldn\'t read that. Enter SpO₂ as a percentage, for example 96, or "not measured".',
    );
    expect(r.plan.next).toBe('spo2');
  });

  it('records "not measured" and moves on', async () => {
    const c: TriageCase = {
      ...emptyCase(),
      chiefComplaint: 'Cough',
      ageYears: 40,
      breathing: 'normal',
      responsiveness: 'alert',
      severeBleeding: false,
      chestPain: false,
      neuroDeficit: false,
    };
    const r = await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: 'spo2', text: 'not measured' },
      mock,
    );
    expect(r.case.unavailable).toContain('spo2');
    expect(r.plan.next).toBe('heartRate');
  });

  it('edits an earlier answer and confirms the change', async () => {
    const c: TriageCase = { ...emptyCase(), chiefComplaint: 'Cough', spo2: 98 };
    const r = await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: 'ageYears', editSlot: 'spo2', text: '86' },
      mock,
    );
    expect(r.case.spo2).toBe(86);
    expect(r.message).toContain('Updated SpO₂ to 86%.');
    expect(r.message).toContain('How old is the patient?');
    const r2 = await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: 'ageYears', editSlot: 'spo2', text: 'n/a' },
      mock,
    );
    expect(r2.message).toContain('Updated SpO₂ to not available.');
  });

  it('proposes a level once the case is complete', async () => {
    const c: TriageCase = {
      ...emptyCase(),
      chiefComplaint: 'Sore throat',
      ageYears: 25,
      breathing: 'normal',
      responsiveness: 'alert',
      severeBleeding: false,
      chestPain: false,
      neuroDeficit: false,
      spo2: 99,
      heartRate: 78,
      respRate: 14,
      systolicBp: 118,
      temperatureC: 37.4,
      painScore: 3,
    };
    const r = await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: 'expectedResources', text: 'none' },
      mock,
    );
    expect(r.resolution.level).toBe(5);
    expect(r.message).toBe(
      'I have enough for a proposal: ESI 5. Review the reasons in the case panel, then confirm or override.',
    );
  });

  it('answers a member of the public with emergency guidance only', async () => {
    const r = await runTriageTurn(
      {
        mode: VOICE_TRIAGE_MODE,
        case: emptyCase(),
        pendingSlot: 'chiefComplaint',
        text: 'I have chest pain, should I go to hospital?',
      },
      mock,
    );
    expect(r.guard).toBe('public-self-report');
    expect(r.message).toBe(PUBLIC_EMERGENCY_GUIDANCE);
    expect(r.case).toEqual(emptyCase());
    expect(r.model.status).toBe('skipped');
  });

  it('removes identifiers before the model sees the text and says so', async () => {
    const provider = createScriptedProvider({ triage: [valid()] });
    const r = await runTriageTurn(
      {
        mode: TRIAGE_MODE,
        case: emptyCase(),
        pendingSlot: 'chiefComplaint',
        text: 'Herr Max Mustermann, DOB 01.02.1960, fall at home',
      },
      provider,
    );
    expect(provider.calls.triage[0]?.text).toBe('[name], DOB [date], fall at home');
    expect(r.case.chiefComplaint).toBe('[name], DOB [date], fall at home');
    expect(r.notes).toContain('2 personal identifiers were removed before processing.');
    expect(r.redactions).toBe(2);
  });

  it('skips de-identification when the policy disables it', async () => {
    const mode = { ...TRIAGE_MODE, safetyPolicy: { ...TRIAGE_MODE.safetyPolicy, deidentifyInput: false } };
    const r = await runTriageTurn(
      { mode, case: emptyCase(), pendingSlot: 'chiefComplaint', text: 'Fall, MRN 123456' },
      mock,
    );
    expect(r.case.chiefComplaint).toBe('Fall, MRN 123456');
    expect(r.redactions).toBe(0);
  });

  it('notes a single removed identifier in the singular', async () => {
    const r = await runTriageTurn(
      { mode: TRIAGE_MODE, case: emptyCase(), pendingSlot: 'chiefComplaint', text: 'Fall, MRN 123456' },
      mock,
    );
    expect(r.notes).toContain('1 personal identifier was removed before processing.');
  });
});

describe('runTriageTurn model validation', () => {
  const c: TriageCase = { ...emptyCase(), chiefComplaint: 'Headache' };

  it('retries once on schema-invalid output, then succeeds', async () => {
    const provider = createScriptedProvider({ triage: [{ nope: true }, valid({ note: 'Noted.' })] });
    const r = await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: 'ageYears', text: '40' },
      provider,
    );
    expect(r.model).toMatchObject({ status: 'ok', attempts: 2, schemaFailures: 1 });
    expect(provider.calls.triage[1]?.correction).toContain('JSON schema');
    expect(r.message.startsWith('Noted.')).toBe(true);
  });

  it('falls back to rules-only after two invalid outputs (including thrown errors)', async () => {
    const provider = createScriptedProvider({ triage: [new Error('timeout'), 'not json'] });
    const r = await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: 'ageYears', text: '40' },
      provider,
    );
    expect(r.model).toMatchObject({ status: 'fallback', attempts: 2, schemaFailures: 2 });
    expect(r.notes).toContain(FALLBACK_NOTE);
    expect(r.case.ageYears).toBe(40);
    expect(r.message).toBe('Is the patient breathing normally?');
  });

  it('rejects and re-asks when the model output contains a diagnosis, drug or treatment advice', async () => {
    const unsafe = valid({
      note: 'Likely a heart attack, give aspirin 300 mg and start an IV line.',
      acuity: { esi: 2, reasons: ['Possible STEMI'] },
    });
    const provider = createScriptedProvider({ triage: [unsafe, valid({ note: 'Noted.' })] });
    const r = await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: 'ageYears', text: '55' },
      provider,
    );
    expect(r.model.violations.map((v) => v.category)).toEqual(
      expect.arrayContaining(['diagnosis', 'medication', 'treatment']),
    );
    expect(provider.calls.triage[1]?.correction).toContain('diagnosis');
    expect(r.message).not.toMatch(/aspirin|heart attack|STEMI/i);
    expect(r.model.status).toBe('ok');
  });

  it('falls back when unsafe output repeats, never showing it', async () => {
    const unsafe = valid({ note: 'Start morphine 5 mg IV.' });
    const r = await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: 'ageYears', text: '55' },
      createScriptedProvider({ triage: [unsafe] }),
    );
    expect(r.model.status).toBe('fallback');
    expect(r.message).not.toMatch(/morphine/i);
  });

  it('holds a lower model level at the rules level and applies a raise', async () => {
    const crit: TriageCase = { ...c, ageYears: 50 };
    const lower = await runTriageTurn(
      { mode: TRIAGE_MODE, case: crit, pendingSlot: 'spo2', text: '86' },
      createScriptedProvider({ triage: [valid({ acuity: { esi: 4, reasons: ['Comfortable at rest'] } })] }),
    );
    expect(lower.resolution).toMatchObject({ level: 2, modelEffect: 'held' });
    expect(lower.model.effect).toBe('held');
    const raise = await runTriageTurn(
      { mode: TRIAGE_MODE, case: crit, pendingSlot: 'spo2', text: '86' },
      createScriptedProvider({
        triage: [valid({ acuity: { esi: 1, reasons: ['Exhausted, speaking in single words'] } })],
      }),
    );
    expect(raise.resolution).toMatchObject({ level: 1, modelEffect: 'raised' });
  });

  it('merges model extraction without overwriting clinician values', async () => {
    const provider = createScriptedProvider({
      triage: [valid({ extracted: { ...emptyExtraction(), chiefComplaint: 'other', heartRate: 120 } })],
    });
    const r = await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: 'ageYears', text: '33, HR 120' },
      provider,
    );
    expect(r.case.chiefComplaint).toBe('Headache');
    expect(r.case.heartRate).toBe(120);
  });

  it('drops a model note when the composed message breaks the policy', async () => {
    // With a policy that also forbids interpretation words, the templated alert ("high-risk") fails
    // the final check, so the model note is dropped rather than shown alongside it.
    const mode = {
      ...TRIAGE_MODE,
      safetyPolicy: { ...TRIAGE_MODE.safetyPolicy, forbiddenOutput: ['interpretation' as const] },
    };
    const provider = createScriptedProvider({ triage: [valid({ note: 'Thanks.' })] });
    const r = await runTriageTurn(
      { mode, case: { ...c, ageYears: 40 }, pendingSlot: 'spo2', text: '88' },
      provider,
    );
    expect(r.message.startsWith('Thanks.')).toBe(false);
    expect(r.message).toContain('Immediate attention');
  });

  it('works without a pending slot', async () => {
    const r = await runTriageTurn(
      { mode: TRIAGE_MODE, case: c, pendingSlot: null, text: 'just a remark' },
      mock,
    );
    expect(r.case).toEqual(c);
  });

  it('builds snapshots with plan summaries', () => {
    const s = snapshot(TRIAGE_MODE, emptyCase());
    expect(s.plan).toMatchObject({ next: 'chiefComplaint', complete: false });
    expect(snapshot({ ...TRIAGE_MODE, slotPlan: null }, emptyCase()).plan.next).toBe('chiefComplaint');
  });
});
