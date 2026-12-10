import { describe, expect, it } from 'vitest';
import {
  emptyCase,
  isFilled,
  isResolved,
  markUnavailable,
  setSlot,
  TriageCaseSchema,
  validateSlotValue,
} from './case';

describe('case helpers', () => {
  it('sets a slot and clears it from unavailable', () => {
    const c = markUnavailable(emptyCase(), 'spo2');
    expect(c.unavailable).toEqual(['spo2']);
    const next = setSlot(c, 'spo2', 95);
    expect(next.spo2).toBe(95);
    expect(next.unavailable).toEqual([]);
    expect(isFilled(next, 'spo2')).toBe(true);
  });

  it('marks a slot unavailable, removing any value, without duplicates', () => {
    const c = markUnavailable(
      markUnavailable(setSlot(emptyCase(), 'heartRate', 80), 'heartRate'),
      'heartRate',
    );
    expect(c.heartRate).toBeUndefined();
    expect(c.unavailable).toEqual(['heartRate']);
    expect(isResolved(c, 'heartRate')).toBe(true);
    expect(isResolved(c, 'spo2')).toBe(false);
  });

  it('validates slot values against physiological bounds', () => {
    expect(validateSlotValue('spo2', 88)).toBe(88);
    expect(validateSlotValue('spo2', 120)).toBeUndefined();
    expect(validateSlotValue('gcs', 7.5)).toBeUndefined();
    expect(validateSlotValue('breathing', 'normal')).toBe('normal');
  });

  it('rejects unknown keys in the case schema', () => {
    expect(TriageCaseSchema.safeParse({ unavailable: [], name: 'x' }).success).toBe(false);
    expect(TriageCaseSchema.parse({})).toEqual({ unavailable: [] });
  });
});
