import { describe, expect, it } from 'vitest';
import { checkOutput } from '../safety/output-filter';
import type { TriageCase } from './case';
import { emptyCase } from './case';
import { evaluateRules, needsImmediateAttention, ruleLevel, TRIAGE_RULES } from './rules';

const c = (v: Partial<TriageCase>): TriageCase => ({ ...emptyCase(), ...v });
const ids = (v: Partial<TriageCase>): string[] => evaluateRules(c(v)).map((r) => r.id);

describe('rule engine', () => {
  it('fires nothing for an empty case', () => {
    expect(evaluateRules(emptyCase())).toEqual([]);
    expect(ruleLevel([])).toBeNull();
    expect(needsImmediateAttention([])).toBe(false);
  });

  it.each([
    [{ breathing: 'not-breathing' }, 'ABC-APNOEA', 1],
    [{ breathing: 'severe-distress' }, 'ABC-SEVERE-RESP-DISTRESS', 1],
    [{ responsiveness: 'unresponsive' }, 'NEURO-UNRESPONSIVE', 1],
    [{ gcs: 8 }, 'NEURO-GCS-LE-8', 1],
    [{ severeBleeding: true }, 'BLEED-SEVERE', 1],
    [{ spo2: 84 }, 'VITAL-SPO2-SEVERE', 1],
    [{ respRate: 7 }, 'VITAL-RR-LOW', 1],
    [{ spo2: 89 }, 'VITAL-SPO2-LOW', 2],
    [{ systolicBp: 89 }, 'VITAL-SBP-LOW', 2],
    [{ heartRate: 151 }, 'VITAL-HR-HIGH', 2],
    [{ heartRate: 39 }, 'VITAL-HR-LOW', 2],
    [{ respRate: 31 }, 'VITAL-RR-HIGH', 2],
    [{ responsiveness: 'voice' }, 'NEURO-ALTERED', 2],
    [{ chestPain: true, ageYears: 40 }, 'HIGHRISK-CHEST-PAIN-ADULT', 2],
    [{ neuroDeficit: true }, 'HIGHRISK-NEURO-DEFICIT', 2],
    [{ ageYears: 0.1, temperatureC: 38.2 }, 'PAED-INFANT-FEVER', 2],
  ] as const)('%o fires %s at ESI %i', (input, id, level) => {
    const fired = evaluateRules(c(input));
    expect(fired.map((r) => r.id)).toContain(id);
    expect(ruleLevel(fired)).toBe(level);
    expect(needsImmediateAttention(fired)).toBe(true);
  });

  it('respects boundaries (strictly beyond the limit)', () => {
    expect(ids({ heartRate: 150 })).not.toContain('VITAL-HR-HIGH');
    expect(ids({ heartRate: 40 })).not.toContain('VITAL-HR-LOW');
    expect(ids({ respRate: 30 })).not.toContain('VITAL-RR-HIGH');
    expect(ids({ respRate: 8 })).not.toContain('VITAL-RR-LOW');
    expect(ids({ spo2: 90 })).toEqual(['ADV-SPO2-BORDERLINE']);
    expect(ids({ systolicBp: 90 })).toEqual([]);
    expect(ids({ gcs: 9 })).toEqual([]);
    expect(ids({ chestPain: true, ageYears: 15 })).toEqual([]);
    expect(ids({ chestPain: true })).toEqual([]);
    expect(ids({ ageYears: 0.3, temperatureC: 39 })).toEqual([]);
    expect(ids({ ageYears: 0.1, temperatureC: 37.9 })).toEqual([]);
  });

  it('uses paediatric limits by age band', () => {
    expect(ids({ ageYears: 0.5, heartRate: 190 })).toEqual(['ADV-DANGER-ZONE-HR']);
    expect(ids({ ageYears: 0.5, heartRate: 205 })).toEqual(['VITAL-HR-HIGH']);
    expect(ids({ ageYears: 3, respRate: 52 })).toEqual(['VITAL-RR-HIGH']);
    expect(ids({ ageYears: 3, respRate: 45 })).toEqual(['ADV-DANGER-ZONE-RR']);
    expect(ids({ ageYears: 8, systolicBp: 78 })).toEqual(['VITAL-SBP-LOW']);
    expect(ids({ ageYears: 8, heartRate: 150 })).toEqual(['ADV-DANGER-ZONE-HR']);
    expect(ids({ ageYears: 0.5, respRate: 18 })).toEqual(['VITAL-RR-LOW']);
  });

  it('fires advisories without forcing a level', () => {
    const fired = evaluateRules(c({ painScore: 8, temperatureC: 40.5, heartRate: 120, respRate: 24 }));
    expect(fired.map((r) => r.id).sort()).toEqual([
      'ADV-DANGER-ZONE-HR',
      'ADV-DANGER-ZONE-RR',
      'ADV-SEVERE-PAIN',
      'ADV-TEMPERATURE',
    ]);
    expect(ruleLevel(fired)).toBeNull();
  });

  it('sorts critical before high-risk before advisory and keeps the most urgent level', () => {
    const fired = evaluateRules(c({ painScore: 9, spo2: 88, breathing: 'not-breathing' }));
    expect(fired.map((r) => r.kind)).toEqual(['critical', 'high-risk', 'advisory']);
    expect(ruleLevel(fired)).toBe(1);
  });

  it('names the exact inputs in every reason, and reasons pass the staff output filter', () => {
    const fired = evaluateRules(
      c({
        breathing: 'not-breathing',
        responsiveness: 'voice',
        gcs: 5,
        severeBleeding: true,
        spo2: 80,
        respRate: 4,
        systolicBp: 60,
        heartRate: 30,
        chestPain: true,
        ageYears: 0.1,
        neuroDeficit: true,
        temperatureC: 38.5,
        painScore: 9,
      }),
    );
    expect(fired.length).toBeGreaterThan(8);
    for (const r of fired) {
      expect(r.reason).toContain('→');
      expect(r.inputs.length).toBeGreaterThan(0);
      expect(checkOutput(r.reason, ['diagnosis', 'medication', 'treatment']).ok, r.reason).toBe(true);
    }
    expect(fired.find((r) => r.id === 'VITAL-SPO2-SEVERE')?.reason).toBe('SpO₂ 80% (< 85%) → severe hypoxia');
  });

  it('has unique rule ids and descriptions', () => {
    const all = TRIAGE_RULES.map((r) => r.id);
    expect(new Set(all).size).toBe(all.length);
    expect(TRIAGE_RULES.every((r) => r.description.length > 0)).toBe(true);
  });
});
