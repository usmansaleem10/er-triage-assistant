import { describe, expect, it } from 'vitest';
import { emptyCase } from './case';
import { ageBand, limitsFor, vitalStatus } from './vitals';

const c = (v: object) => ({ ...emptyCase(), ...v });

describe('age bands', () => {
  it.each([
    [undefined, 'adult'],
    [0.5, 'infant'],
    [1, 'toddler'],
    [4.9, 'toddler'],
    [5, 'child'],
    [11.9, 'child'],
    [12, 'adult'],
  ] as const)('age %s → %s', (age, band) => {
    expect(ageBand(age)).toBe(band);
  });

  it('uses adult limits when age is unknown', () => {
    expect(limitsFor(emptyCase()).heartRate.high).toBe(150);
  });
});

describe('vitalStatus', () => {
  it('classifies each vital', () => {
    expect(vitalStatus(c({ spo2: 88 }), 'spo2')).toBe('critical');
    expect(vitalStatus(c({ spo2: 91 }), 'spo2')).toBe('warning');
    expect(vitalStatus(c({ spo2: 97 }), 'spo2')).toBe('normal');
    expect(vitalStatus(c({ heartRate: 160 }), 'heartRate')).toBe('critical');
    expect(vitalStatus(c({ heartRate: 35 }), 'heartRate')).toBe('critical');
    expect(vitalStatus(c({ heartRate: 120 }), 'heartRate')).toBe('warning');
    expect(vitalStatus(c({ heartRate: 120, ageYears: 2 }), 'heartRate')).toBe('normal');
    expect(vitalStatus(c({ respRate: 6 }), 'respRate')).toBe('critical');
    expect(vitalStatus(c({ respRate: 35 }), 'respRate')).toBe('critical');
    expect(vitalStatus(c({ respRate: 24 }), 'respRate')).toBe('warning');
    expect(vitalStatus(c({ respRate: 16 }), 'respRate')).toBe('normal');
    expect(vitalStatus(c({ systolicBp: 85 }), 'systolicBp')).toBe('critical');
    expect(vitalStatus(c({ systolicBp: 120 }), 'systolicBp')).toBe('normal');
    expect(vitalStatus(c({ temperatureC: 40.2 }), 'temperatureC')).toBe('warning');
    expect(vitalStatus(c({ temperatureC: 34 }), 'temperatureC')).toBe('warning');
    expect(vitalStatus(c({ temperatureC: 37 }), 'temperatureC')).toBe('normal');
    expect(vitalStatus(c({ gcs: 8 }), 'gcs')).toBe('critical');
    expect(vitalStatus(c({ gcs: 13 }), 'gcs')).toBe('warning');
    expect(vitalStatus(c({ gcs: 15 }), 'gcs')).toBe('normal');
    expect(vitalStatus(c({ painScore: 8 }), 'painScore')).toBe('warning');
    expect(vitalStatus(c({ painScore: 2 }), 'painScore')).toBe('normal');
    expect(vitalStatus(c({ ageYears: 30 }), 'ageYears')).toBe('normal');
    expect(vitalStatus(emptyCase(), 'spo2')).toBe('missing');
  });
});
