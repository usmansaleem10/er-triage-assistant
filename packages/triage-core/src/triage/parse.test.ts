import { describe, expect, it } from 'vitest';
import {
  firstNumber,
  isUnavailableAnswer,
  parseAge,
  parseAnswer,
  parseBreathing,
  parseResources,
  parseResponsiveness,
  parseTemperatureC,
  parseYesNo,
} from './parse';

describe('parseAnswer', () => {
  it.each([
    ['spo2', '88%', 88],
    ['spo2', 'sats 91', 91],
    ['heartRate', '128 bpm', 128],
    ['respRate', '32', 32],
    ['systolicBp', '85/50', 85],
    ['gcs', '8', 8],
    ['painScore', '7/10', 7],
    ['temperatureC', '38,4', 38.4],
    ['temperatureC', '101.3F', 38.5],
    ['ageYears', '58', 58],
    ['ageYears', '8 months', 0.667],
    ['chestPain', 'yes, crushing', true],
    ['severeBleeding', 'no', false],
    ['neuroDeficit', 'denies', false],
    ['breathing', 'laboured', 'increased-effort'],
    ['responsiveness', 'responds to pain', 'pain'],
    ['expectedResources', 'two or more', 'many'],
    ['chiefComplaint', '  fall   from ladder ', 'fall from ladder'],
  ] as const)('reads %s from "%s"', (slot, text, value) => {
    expect(parseAnswer(slot, text)).toEqual({ kind: 'value', slot, value });
  });

  it.each(['not measured', 'N/A', 'unknown', "don't know", 'skip', 'unable to measure'])(
    'treats "%s" as unavailable',
    (text) => {
      expect(parseAnswer('spo2', text)).toEqual({ kind: 'unavailable', slot: 'spo2' });
      expect(isUnavailableAnswer(text)).toBe(true);
    },
  );

  it('rejects unreadable and out-of-range answers', () => {
    expect(parseAnswer('spo2', 'pinkish')).toEqual({ kind: 'invalid', slot: 'spo2' });
    expect(parseAnswer('spo2', '140')).toEqual({ kind: 'invalid', slot: 'spo2' });
    expect(parseAnswer('chestPain', 'maybe')).toEqual({ kind: 'invalid', slot: 'chestPain' });
    expect(parseAnswer('chiefComplaint', 'x')).toEqual({ kind: 'invalid', slot: 'chiefComplaint' });
  });

  it('never treats a complaint as unavailable', () => {
    expect(parseAnswer('chiefComplaint', 'unknown')).toEqual({
      kind: 'value',
      slot: 'chiefComplaint',
      value: 'unknown',
    });
  });
});

describe('field parsers', () => {
  it('finds the first number', () => {
    expect(firstNumber('bp 120/80')).toBe(120);
    expect(firstNumber('none')).toBeUndefined();
  });

  it('parses ages in years, months, weeks and days', () => {
    expect(parseAge('3 years')).toBe(3);
    expect(parseAge('6 mo')).toBe(0.5);
    expect(parseAge('10 weeks')).toBeCloseTo(0.192, 3);
    expect(parseAge('14 days')).toBeCloseTo(0.038, 3);
    expect(parseAge('newborn')).toBeUndefined();
    expect(parseAge('-3')).toBeUndefined();
  });

  it('converts Fahrenheit temperatures', () => {
    expect(parseTemperatureC('37.2')).toBe(37.2);
    expect(parseTemperatureC('98.6')).toBe(37);
    expect(parseTemperatureC('99 fahrenheit')).toBe(37.2);
    expect(parseTemperatureC('warm')).toBeUndefined();
  });

  it('parses yes and no', () => {
    expect(parseYesNo('Yep')).toBe(true);
    expect(parseYesNo('nope')).toBe(false);
    expect(parseYesNo('patient denies it')).toBe(false);
    expect(parseYesNo('perhaps')).toBeUndefined();
  });

  it('parses breathing, keeping "not breathing normally" apart from apnoea', () => {
    expect(parseBreathing('not breathing')).toBe('not-breathing');
    expect(parseBreathing('apnoeic')).toBe('not-breathing');
    expect(parseBreathing('not breathing normally, wheezy')).toBe('increased-effort');
    expect(parseBreathing('gasping, cannot speak')).toBe('severe-distress');
    expect(parseBreathing('normal')).toBe('normal');
    expect(parseBreathing('hmm')).toBeUndefined();
  });

  it('parses AVPU responsiveness', () => {
    expect(parseResponsiveness('unconscious')).toBe('unresponsive');
    expect(parseResponsiveness('P')).toBe('pain');
    expect(parseResponsiveness('drowsy')).toBe('voice');
    expect(parseResponsiveness('alert and oriented')).toBe('alert');
    expect(parseResponsiveness('?')).toBeUndefined();
  });

  it('parses expected resources', () => {
    expect(parseResources('several')).toBe('many');
    expect(parseResources('just one')).toBe('one');
    expect(parseResources('none')).toBe('none');
    expect(parseResources('lots?')).toBeUndefined();
  });
});
