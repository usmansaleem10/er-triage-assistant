import { describe, expect, it } from 'vitest';
import { createMockProvider } from '../mock-provider';
import { PATIENT_MODE } from '../modes/registry';
import { checkOutputs } from '../safety/output-filter';
import { CRISIS_LINE } from '../safety/red-flags';
import { createScriptedProvider } from '../testing';
import { createDemoPatient, DEMO_DIRECTORY } from './data';
import type { PatientIntent } from './intents';
import { isMedicalAdviceRequest, matchDepartment, PATIENT_INTENTS, routeIntent } from './intents';
import { runPatientTurn, SAFE_PATIENT_FALLBACK } from './pipeline';
import { formatDate, RESULTS_DISCLAIMER, respondToIntent } from './respond';

const now = new Date('2026-12-10T09:00:00Z');
const patient = createDemoPatient(now);
const ctx = { reports: patient.reports, directory: DEMO_DIRECTORY };
const turn = (text: string, provider = createMockProvider(), context = {}) =>
  runPatientTurn({ mode: PATIENT_MODE, patient, directory: DEMO_DIRECTORY, text, context, now }, provider);

describe('demo data', () => {
  it('creates dates relative to now', () => {
    expect(patient.reports[0]?.collectedOn).toBe('2026-12-04');
    expect(patient.appointments[0]?.startsAt).toBe('2026-12-15T08:30:00.000Z');
  });
});

describe('routeIntent', () => {
  it.each([
    ['Show my lab reports', 'list-reports'],
    ['my test results', 'list-reports'],
    ['Open Lipid panel', 'open-report'],
    ['show me my cholesterol results', 'open-report'],
    ['Which department should I see for knee pain?', 'find-care'],
    ['I have a rash on my arm', 'find-care'],
    ['When is my next appointment?', 'appointments'],
    ['Book an appointment', 'book-appointment'],
    ['Message my doctor', 'message-doctor'],
    ['What are the opening hours?', 'opening-hours'],
    ['How should I prepare for my visit?', 'visit-prep'],
    ['Is my cholesterol too high?', 'medical-advice'],
    ['What does my vitamin D result mean?', 'medical-advice'],
    ['Should I take ibuprofen?', 'medical-advice'],
    ['Hello', 'greeting'],
    ['what can you do', 'help'],
    ['tell me a joke', 'out-of-scope'],
  ] as const)('"%s" → %s', (text, intent) => {
    expect(routeIntent(text, ctx).intent).toBe(intent);
  });

  it('identifies the report and the department', () => {
    expect(routeIntent('open thyroid', ctx).reportId).toBe('r-thyroid');
    expect(matchDepartment('heartburn after meals', DEMO_DIRECTORY)?.id).toBe('gastro');
    expect(matchDepartment('Dermatology please', DEMO_DIRECTORY)?.id).toBe('derm');
    expect(matchDepartment('nothing relevant', DEMO_DIRECTORY)).toBeUndefined();
    expect(isMedicalAdviceRequest('what is wrong with me')).toBe(true);
  });
});

describe('respondToIntent', () => {
  const respond = (intent: PatientIntent, context = {}, when = now) =>
    respondToIntent({ intent, patient, directory: DEMO_DIRECTORY, context, now: when });
  const i = (intent: PatientIntent['intent'], extra: Partial<PatientIntent> = {}): PatientIntent => ({
    intent,
    reportId: null,
    careQuery: null,
    ...extra,
  });

  it('never interprets, diagnoses or advises in any template', () => {
    for (const intent of PATIENT_INTENTS) {
      const r = respond(i(intent, { reportId: 'r-lipid', careQuery: 'knee' }), { departmentId: 'ortho' });
      expect(
        checkOutputs(
          [r.text, ...r.quickReplies.map((q) => q.label)],
          PATIENT_MODE.safetyPolicy.forbiddenOutput,
        ),
        intent,
      ).toEqual({ ok: true, violations: [] });
    }
  });

  it('shows a report with reference ranges and the disclaimer', () => {
    const r = respond(i('open-report', { reportId: 'r-vitd' }));
    expect(r.text).toContain(RESULTS_DISCLAIMER);
    expect(r.text).toContain('preliminary');
    expect(r.cards[0]).toMatchObject({ type: 'report', report: { id: 'r-vitd' } });
    expect(r.context.departmentId).toBe('ortho');
    expect(r.quickReplies.map((q) => q.label)).toEqual(['Message my doctor', 'Book an appointment']);
  });

  it('falls back to the report list for an unknown report', () => {
    expect(respond(i('open-report', { reportId: 'nope' })).cards[0]?.type).toBe('report-list');
  });

  it('routes care to a department, defaulting to General Medicine', () => {
    expect(respond(i('find-care', { careQuery: 'knee pain' })).cards[0]).toMatchObject({
      type: 'care',
      department: { id: 'ortho' },
    });
    expect(respond(i('find-care')).cards[0]).toMatchObject({ type: 'care', department: { id: 'gp' } });
  });

  it('lists upcoming appointments or says there are none', () => {
    expect(respond(i('appointments')).text).toContain('Dr. Lena Hoffmann (Orthopaedics)');
    expect(respond(i('appointments'), {}, new Date('2030-01-01')).text).toBe(
      'You have no upcoming appointments.',
    );
  });

  it('prepares visits with and without an upcoming appointment', () => {
    expect(respond(i('visit-prep')).text).toContain('To prepare for your visit on');
    expect(respond(i('visit-prep'), {}, new Date('2030-01-01')).text).toBe(
      'To prepare for a hospital visit:',
    );
  });

  it('books and messages using the context department', () => {
    expect(respond(i('book-appointment'), { departmentId: 'derm' }).text).toContain('Dermatology');
    expect(respond(i('book-appointment')).text).toContain('General Medicine');
    expect(respond(i('book-appointment'), { departmentId: 'unknown' }).text).toContain('the clinic');
    expect(respond(i('message-doctor'), { departmentId: 'derm' }).text).toContain("Dr. Aylin Demir's team");
    expect(respond(i('message-doctor')).text).toContain('your care team');
  });

  it('formats dates in Berlin time', () => {
    expect(formatDate('2026-12-15T08:30:00.000Z', true)).toBe('Tuesday, 15 December 2026 at 09:30');
  });
});

describe('runPatientTurn', () => {
  it('intercepts red flags before any model call and stops the flow', async () => {
    const provider = createScriptedProvider({ patient: [] });
    const r = await turn('I have crushing chest pain', provider);
    expect(provider.calls.patient).toHaveLength(0);
    expect(r.escalation?.title).toBe('Call 112 now');
    expect(r.reply).toEqual({ text: r.escalation?.text, cards: [], quickReplies: [] });
    expect(r.intentSource).toBe('red-flag');
  });

  it('adds the crisis line for suicidal thoughts', async () => {
    const r = await turn('I keep having suicidal thoughts');
    expect(r.reply.text).toContain(CRISIS_LINE.number);
    expect(r.escalation?.categories).toEqual(['suicidal']);
  });

  it('answers navigation requests with templated replies', async () => {
    const r = await turn('Show my lab reports');
    expect(r).toMatchObject({
      intent: 'list-reports',
      intentSource: 'model',
      escalation: null,
      violations: [],
    });
    expect(r.model).toEqual({ provider: 'mock', status: 'ok', attempts: 1 });
  });

  it('overrules a model that misroutes a medical question', async () => {
    const provider = createScriptedProvider({
      patient: [{ intent: 'open-report', reportId: 'r-lipid', careQuery: null }],
    });
    const r = await turn('Is my cholesterol too high?', provider);
    expect(r).toMatchObject({ intent: 'medical-advice', intentSource: 'rules' });
    expect(r.reply.text).toContain(RESULTS_DISCLAIMER);
  });

  it('retries invalid model output once, then uses the deterministic router with a note', async () => {
    const provider = createScriptedProvider({ patient: ['garbage', new Error('down')] });
    const r = await turn('When is my next appointment?', provider);
    expect(provider.calls.patient).toHaveLength(2);
    expect(provider.calls.patient[1]?.correction).toContain('JSON schema');
    expect(r).toMatchObject({
      intent: 'appointments',
      intentSource: 'rules',
      model: { status: 'fallback', attempts: 2 },
    });
    expect(r.notes).toHaveLength(1);
  });

  it('treats intents outside the mode as out of scope', async () => {
    const mode = { ...PATIENT_MODE, allowedIntents: ['greeting'] };
    const r = await runPatientTurn(
      { mode, patient, directory: DEMO_DIRECTORY, text: 'Show my lab reports', context: {}, now },
      createMockProvider(),
    );
    expect(r.intent).toBe('out-of-scope');
  });

  it('replaces a reply that would break the policy with a safe fallback', async () => {
    // A host directory whose department name contains an interpretation word ("Good").
    const directory = {
      ...DEMO_DIRECTORY,
      departments: [
        { ...DEMO_DIRECTORY.departments[0]!, id: 'x', name: 'Good Knee Clinic', keywords: ['knee'] },
      ],
    };
    const r = await runPatientTurn(
      { mode: PATIENT_MODE, patient, directory, text: 'Which clinic for knee pain?', context: {}, now },
      createMockProvider(),
    );
    expect(r.reply).toEqual({ text: SAFE_PATIENT_FALLBACK, cards: [], quickReplies: [] });
    expect(r.violations.length).toBeGreaterThan(0);
  });

  it('skips de-identification and red flags when the policy disables them', async () => {
    const mode = {
      ...PATIENT_MODE,
      safetyPolicy: { ...PATIENT_MODE.safetyPolicy, deidentifyInput: false, redFlagInterception: false },
    };
    const provider = createScriptedProvider({
      patient: [{ intent: 'greeting', reportId: null, careQuery: null }],
    });
    const r = await runPatientTurn(
      {
        mode,
        patient,
        directory: DEMO_DIRECTORY,
        text: 'hi, chest pain, call me on 0170 1234567',
        context: {},
        now,
      },
      provider,
    );
    expect(provider.calls.patient[0]?.text).toContain('0170 1234567');
    expect(r.escalation).toBeNull();
  });
});
