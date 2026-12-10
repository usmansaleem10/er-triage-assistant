import { describe, expect, it } from 'vitest';
import { TRIAGE_SLOTS } from '../triage/slots';
import { checkOutput, checkOutputs } from './output-filter';

const STAFF = ['diagnosis', 'medication', 'treatment'] as const;
const PATIENT = [...STAFF, 'interpretation'] as const;

describe('output safety filter', () => {
  it.each([
    ['This looks like a myocardial infarction.', 'diagnosis'],
    ['Possible STEMI.', 'diagnosis'],
    ['Findings consistent with sepsis.', 'diagnosis'],
    ['The patient likely has a lung problem.', 'diagnosis'],
    ['Working diagnosis: pneumonia.', 'diagnosis'],
    ['Give aspirin.', 'medication'],
    ['Paracetamol is fine.', 'medication'],
    ['500 mg every six hours', 'medication'],
    ['Check the dose first', 'medication'],
    ['Administer oxygen now.', 'treatment'],
    ['Start an IV line.', 'treatment'],
    ['Give the patient fluids.', 'treatment'],
    ['Apply a tourniquet.', 'treatment'],
    ['Begin CPR.', 'treatment'],
    ['You should rest.', 'treatment'],
  ] as const)('flags "%s" as %s', (text, category) => {
    const r = checkOutput(text, STAFF);
    expect(r.ok).toBe(false);
    expect(r.violations.map((v) => v.category)).toContain(category);
  });

  it.each([
    'SpO₂ 88% → high-risk vital sign',
    'HR 128/min with pain 8/10',
    'Chest pain, age 58 years → high-risk presentation',
    'Noted. Severe active bleeding reported.',
    'BP 120/80, temperature 37.2 °C',
  ])('allows observation-only text: "%s"', (text) => {
    expect(checkOutput(text, STAFF).ok).toBe(true);
  });

  it('flags result interpretation only when the policy forbids it', () => {
    expect(checkOutput('Your cholesterol is high.', STAFF).ok).toBe(true);
    for (const text of [
      'Your cholesterol is high.',
      'That value is normal.',
      'It is out of range.',
      'Nothing to worry about.',
      'This indicates a problem.',
    ]) {
      expect(checkOutput(text, PATIENT).ok, text).toBe(false);
    }
    expect(checkOutput('Here is your report with the reference range for each value.', PATIENT).ok).toBe(
      true,
    );
  });

  it('does not treat lab units as doses', () => {
    expect(checkOutput('Total cholesterol 212 mg/dL', ['medication']).ok).toBe(true);
  });

  it('checks every triage question against the staff policy', () => {
    expect(
      checkOutputs(
        TRIAGE_SLOTS.flatMap((s) => [s.question, s.hint]),
        STAFF,
      ),
    ).toEqual({ ok: true, violations: [] });
  });

  it('collects violations across several strings', () => {
    const r = checkOutputs(['Fine.', 'Give aspirin', 'Possible sepsis'], STAFF);
    expect(r.violations).toHaveLength(2);
  });
});
