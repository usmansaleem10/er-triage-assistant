import { describe, expect, it } from 'vitest';
import type { TriageCase } from './case';
import { emptyCase, markUnavailable } from './case';
import { ClinicianDecisionSchema, validateOverride } from './decision';
import { formatAge, formatSlotValue } from './format';
import { buildHandoverNote } from './handover';
import { resolveEsi } from './resolve';
import { evaluateRules } from './rules';

describe('formatting', () => {
  it('formats ages', () => {
    expect(formatAge(0.01)).toBe('4 days');
    expect(formatAge(1 / 365)).toBe('1 day');
    expect(formatAge(1 / 12)).toBe('1 month');
    expect(formatAge(0.5)).toBe('6 months');
    expect(formatAge(42.7)).toBe('42 years');
  });

  it('formats slot values', () => {
    const c: TriageCase = {
      ...emptyCase(),
      ageYears: 30,
      spo2: 95,
      heartRate: 80,
      systolicBp: 120,
      temperatureC: 37,
      painScore: 3,
      chestPain: false,
      breathing: 'increased-effort',
      expectedResources: 'many',
      chiefComplaint: 'Cough',
      gcs: 14,
    };
    expect(formatSlotValue(c, 'spo2')).toBe('95%');
    expect(formatSlotValue(c, 'heartRate')).toBe('80/min');
    expect(formatSlotValue(c, 'systolicBp')).toBe('120 mmHg');
    expect(formatSlotValue(c, 'temperatureC')).toBe('37.0 °C');
    expect(formatSlotValue(c, 'painScore')).toBe('3/10');
    expect(formatSlotValue(c, 'chestPain')).toBe('no');
    expect(formatSlotValue({ ...c, chestPain: true }, 'chestPain')).toBe('yes');
    expect(formatSlotValue(c, 'breathing')).toBe('increased effort');
    expect(formatSlotValue(c, 'expectedResources')).toBe('two or more');
    expect(formatSlotValue(c, 'chiefComplaint')).toBe('Cough');
    expect(formatSlotValue(c, 'gcs')).toBe('14');
    expect(formatSlotValue(c, 'respRate')).toBeUndefined();
  });
});

describe('override validation', () => {
  it('requires a reason of at least 10 characters and a different level', () => {
    expect(validateOverride({ level: 1, previousLevel: 2, reason: '  ' })).toBe('reason-required');
    expect(validateOverride({ level: 1, previousLevel: 2, reason: 'looks bad' })).toBe('reason-too-short');
    expect(validateOverride({ level: 2, previousLevel: 2, reason: 'Clinical gestalt, deteriorating' })).toBe(
      'same-level',
    );
    expect(
      validateOverride({ level: 1, previousLevel: 2, reason: 'Clinical gestalt, deteriorating' }),
    ).toBeNull();
  });

  it('rejects an override without a reason at schema level', () => {
    expect(
      ClinicianDecisionSchema.safeParse({
        kind: 'overridden',
        level: 1,
        previousLevel: 2,
        reason: '',
        at: 'x',
      }).success,
    ).toBe(false);
  });
});

describe('handover note', () => {
  const c: TriageCase = markUnavailable(
    { ...emptyCase(), chiefComplaint: 'Shortness of breath', ageYears: 70, spo2: 88, painScore: 8 },
    'temperatureC',
  );
  const fired = evaluateRules(c);
  const resolution = resolveEsi({ case: c, fired, complete: false, model: null });

  it('lists inputs, rules, advisories, proposal and a pending decision', () => {
    const note = buildHandoverNote({
      case: c,
      fired,
      resolution,
      decision: null,
      now: new Date('2026-12-10T08:15:00Z'),
    });
    expect(note).toContain('TRIAGE HANDOVER (decision support, not a diagnosis)');
    expect(note).toContain('Time: 2026-12-10 08:15 UTC');
    expect(note).toContain('SpO₂: 88%');
    expect(note).toContain('Temperature: not available');
    expect(note).toContain('[VITAL-SPO2-LOW] SpO₂ 88% → high-risk vital sign');
    expect(note).toContain('Advisories:');
    expect(note).toContain('Proposed ESI: 2');
    expect(note).toContain('Clinician decision: pending');
  });

  it('records confirmations and overrides with the reason', () => {
    const confirmed = buildHandoverNote({
      case: c,
      fired,
      resolution,
      decision: { kind: 'confirmed', level: 2, at: 'x' },
    });
    expect(confirmed).toContain('confirmed ESI 2');
    const overridden = buildHandoverNote({
      case: c,
      fired,
      resolution,
      decision: {
        kind: 'overridden',
        level: 1,
        previousLevel: 2,
        reason: 'Tiring rapidly, speaking in words',
        at: 'x',
      },
    });
    expect(overridden).toContain('overridden from ESI 2 to ESI 1');
    expect(overridden).toContain('Override reason: Tiring rapidly, speaking in words');
  });

  it('says when no proposal exists yet', () => {
    const empty = emptyCase();
    const note = buildHandoverNote({
      case: empty,
      fired: [],
      resolution: resolveEsi({ case: empty, fired: [], complete: false, model: null }),
      decision: null,
    });
    expect(note).toContain('not yet available');
    expect(note).not.toContain('Safety rules fired');
  });
});
