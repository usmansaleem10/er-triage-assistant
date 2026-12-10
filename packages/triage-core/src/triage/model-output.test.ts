import { describe, expect, it } from 'vitest';
import { emptyCase } from './case';
import { extractFromFreeText } from './freetext';
import { emptyExtraction, mergeExtraction, toModelAcuity, TriageModelOutputSchema } from './model-output';

describe('model output schema', () => {
  it('accepts a complete, valid output', () => {
    const out = { extracted: emptyExtraction(), acuity: { esi: 2, reasons: ['HR 150/min'] }, note: null };
    expect(TriageModelOutputSchema.safeParse(out).success).toBe(true);
  });

  it('rejects missing fields, extra fields and out-of-range ESI', () => {
    expect(TriageModelOutputSchema.safeParse({ extracted: emptyExtraction(), acuity: null }).success).toBe(
      false,
    );
    expect(
      TriageModelOutputSchema.safeParse({
        extracted: emptyExtraction(),
        acuity: null,
        note: null,
        diagnosis: 'x',
      }).success,
    ).toBe(false);
    expect(
      TriageModelOutputSchema.safeParse({
        extracted: emptyExtraction(),
        acuity: { esi: 6, reasons: [] },
        note: null,
      }).success,
    ).toBe(false);
  });
});

describe('mergeExtraction', () => {
  it('fills only empty slots with valid values', () => {
    const c = { ...emptyCase(), spo2: 97, unavailable: ['heartRate' as const] };
    const extracted = { ...emptyExtraction(), spo2: 80, heartRate: 110, respRate: 500, chestPain: true };
    const merged = mergeExtraction(c, extracted);
    expect(merged.case.spo2).toBe(97);
    expect(merged.case.heartRate).toBe(110);
    expect(merged.case.unavailable).toEqual([]);
    expect(merged.case.respRate).toBeUndefined();
    expect(merged.filled).toEqual(['chestPain', 'heartRate']);
  });

  it('converts acuity', () => {
    expect(toModelAcuity(null)).toBeNull();
    expect(toModelAcuity({ esi: 3, reasons: ['a'] })).toEqual({ esi: 3, reasons: ['a'] });
  });
});

describe('extractFromFreeText', () => {
  it('pulls structured facts from a description', () => {
    expect(extractFromFreeText('58 y/o male, chest pain, sats 88%, HR 124, RR 28, BP 92/60')).toEqual({
      ageYears: 58,
      spo2: 88,
      heartRate: 124,
      respRate: 28,
      systolicBp: 92,
      chestPain: true,
    });
    expect(extractFromFreeText('found unresponsive, not breathing')).toEqual({
      responsiveness: 'unresponsive',
      breathing: 'not-breathing',
    });
    expect(extractFromFreeText('3 month old with fever')).toEqual({ ageYears: 0.25 });
  });

  it('ignores negated chest pain and invalid values', () => {
    expect(extractFromFreeText('denies chest pain, sats 300')).toEqual({});
    expect(extractFromFreeText('200 years old')).toEqual({});
  });
});
