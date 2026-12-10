import { describe, expect, it } from 'vitest';
import type { TriageCase } from './case';
import { emptyCase, markUnavailable } from './case';
import { applicableSlots, planState } from './plan';
import { getSlot, TRIAGE_SLOTS } from './slots';

const full: TriageCase = {
  unavailable: [],
  chiefComplaint: 'Ankle injury',
  ageYears: 30,
  breathing: 'normal',
  responsiveness: 'alert',
  severeBleeding: false,
  chestPain: false,
  neuroDeficit: false,
  spo2: 98,
  heartRate: 80,
  respRate: 14,
  systolicBp: 125,
  temperatureC: 36.8,
  painScore: 4,
  expectedResources: 'one',
};

describe('slot plan', () => {
  it('starts with the presenting complaint', () => {
    const s = planState(emptyCase());
    expect(s.next?.id).toBe('chiefComplaint');
    expect(s.complete).toBe(false);
    expect(s.progress).toEqual({ done: 0, total: TRIAGE_SLOTS.length - 1 });
  });

  it('asks GCS only when the patient is not alert', () => {
    expect(applicableSlots({ ...emptyCase(), responsiveness: 'alert' }).map((s) => s.id)).not.toContain(
      'gcs',
    );
    expect(applicableSlots({ ...emptyCase(), responsiveness: 'voice' }).map((s) => s.id)).toContain('gcs');
  });

  it('is complete when every required slot is filled or unavailable', () => {
    const s = planState(full);
    expect(s.complete).toBe(true);
    expect(s.next).toBeNull();
    expect(s.missing).toEqual([]);
    const partial = markUnavailable(markUnavailable(full, 'spo2'), 'temperatureC');
    expect(planState(partial).complete).toBe(true);
    expect(planState(partial).unavailable).toEqual(['spo2', 'temperatureC']);
  });

  it('treats GCS as optional but still asks for it', () => {
    const c: TriageCase = { ...full, responsiveness: 'pain' };
    const s = planState(c);
    expect(s.next?.id).toBe('gcs');
    expect(s.complete).toBe(true);
  });

  it('skips slots already filled by extraction', () => {
    const s = planState({ ...emptyCase(), chiefComplaint: 'x y', ageYears: 50, spo2: 90 });
    expect(s.next?.id).toBe('breathing');
    expect(s.missing).not.toContain('spo2');
    expect(s.filled).toEqual(['chiefComplaint', 'ageYears', 'spo2']);
  });

  it('looks up slots and rejects unknown ids', () => {
    expect(getSlot('spo2').unit).toBe('%');
    expect(() => getSlot('spo2', [])).toThrow('Unknown slot');
  });
});
