import type { EsiLevel, SlotId, TriageCase } from './case';
import { formatAge } from './format';
import { limitsFor, SPO2_CRITICAL, SPO2_DANGER, SPO2_SEVERE } from './vitals';

/**
 * - critical: needs an immediate life-saving intervention, forces ESI 1
 * - high-risk: must not wait, forces ESI 2 (or more urgent)
 * - advisory: shown to the clinician, never changes the level by itself
 */
export type RuleKind = 'critical' | 'high-risk' | 'advisory';

export interface FiredRule {
  readonly id: string;
  readonly kind: RuleKind;
  /** The least urgent ESI level allowed while this rule fires. Null for advisories. */
  readonly level: EsiLevel | null;
  /** Human-readable reason naming the exact inputs, e.g. "SpO₂ 88% → high-risk vital sign". */
  readonly reason: string;
  readonly inputs: readonly SlotId[];
}

export interface RuleDefinition {
  readonly id: string;
  readonly kind: RuleKind;
  readonly description: string;
  readonly evaluate: (c: TriageCase) => Omit<FiredRule, 'id' | 'kind' | 'level'> | null;
}

const LEVEL: Record<RuleKind, EsiLevel | null> = { critical: 1, 'high-risk': 2, advisory: null };

function fire(reason: string, ...inputs: SlotId[]): Omit<FiredRule, 'id' | 'kind' | 'level'> {
  return { reason, inputs };
}

export const TRIAGE_RULES: readonly RuleDefinition[] = [
  {
    id: 'ABC-APNOEA',
    kind: 'critical',
    description: 'Not breathing',
    evaluate: (c) =>
      c.breathing === 'not-breathing'
        ? fire('Not breathing → immediate life-saving intervention', 'breathing')
        : null,
  },
  {
    id: 'ABC-SEVERE-RESP-DISTRESS',
    kind: 'critical',
    description: 'Severe respiratory distress',
    evaluate: (c) =>
      c.breathing === 'severe-distress'
        ? fire('Severe respiratory distress → immediate intervention', 'breathing')
        : null,
  },
  {
    id: 'NEURO-UNRESPONSIVE',
    kind: 'critical',
    description: 'Unresponsive (AVPU U)',
    evaluate: (c) =>
      c.responsiveness === 'unresponsive'
        ? fire('Unresponsive (AVPU U) → immediate intervention', 'responsiveness')
        : null,
  },
  {
    id: 'NEURO-GCS-LE-8',
    kind: 'critical',
    description: 'GCS 8 or below',
    evaluate: (c) =>
      c.gcs !== undefined && c.gcs <= 8 ? fire(`GCS ${String(c.gcs)} (≤ 8) → airway at risk`, 'gcs') : null,
  },
  {
    id: 'BLEED-SEVERE',
    kind: 'critical',
    description: 'Severe uncontrolled bleeding',
    evaluate: (c) =>
      c.severeBleeding === true
        ? fire('Severe active bleeding → immediate intervention', 'severeBleeding')
        : null,
  },
  {
    id: 'VITAL-SPO2-SEVERE',
    kind: 'critical',
    description: `SpO₂ below ${String(SPO2_SEVERE)}%`,
    evaluate: (c) =>
      c.spo2 !== undefined && c.spo2 < SPO2_SEVERE
        ? fire(`SpO₂ ${String(c.spo2)}% (< ${String(SPO2_SEVERE)}%) → severe hypoxia`, 'spo2')
        : null,
  },
  {
    id: 'VITAL-RR-LOW',
    kind: 'critical',
    description: 'Respiratory rate below the age-band limit',
    evaluate: (c) => {
      const l = limitsFor(c);
      return c.respRate !== undefined && c.respRate < l.respRate.low
        ? fire(
            `RR ${String(c.respRate)}/min (< ${String(l.respRate.low)} for ${l.label}) → inadequate breathing`,
            'respRate',
            'ageYears',
          )
        : null;
    },
  },
  {
    id: 'VITAL-SPO2-LOW',
    kind: 'high-risk',
    description: `SpO₂ below ${String(SPO2_CRITICAL)}%`,
    evaluate: (c) =>
      c.spo2 !== undefined && c.spo2 < SPO2_CRITICAL
        ? fire(`SpO₂ ${String(c.spo2)}% → high-risk vital sign`, 'spo2')
        : null,
  },
  {
    id: 'VITAL-SBP-LOW',
    kind: 'high-risk',
    description: 'Systolic BP below the age-band limit',
    evaluate: (c) => {
      const l = limitsFor(c);
      return c.systolicBp !== undefined && c.systolicBp < l.systolicBpLow
        ? fire(
            `Systolic BP ${String(c.systolicBp)} mmHg (< ${String(l.systolicBpLow)} for ${l.label}) → high-risk vital sign`,
            'systolicBp',
            'ageYears',
          )
        : null;
    },
  },
  {
    id: 'VITAL-HR-HIGH',
    kind: 'high-risk',
    description: 'Heart rate above the age-band limit',
    evaluate: (c) => {
      const l = limitsFor(c);
      return c.heartRate !== undefined && c.heartRate > l.heartRate.high
        ? fire(
            `HR ${String(c.heartRate)}/min (> ${String(l.heartRate.high)} for ${l.label}) → high-risk vital sign`,
            'heartRate',
            'ageYears',
          )
        : null;
    },
  },
  {
    id: 'VITAL-HR-LOW',
    kind: 'high-risk',
    description: 'Heart rate below the age-band limit',
    evaluate: (c) => {
      const l = limitsFor(c);
      return c.heartRate !== undefined && c.heartRate < l.heartRate.low
        ? fire(
            `HR ${String(c.heartRate)}/min (< ${String(l.heartRate.low)} for ${l.label}) → high-risk vital sign`,
            'heartRate',
            'ageYears',
          )
        : null;
    },
  },
  {
    id: 'VITAL-RR-HIGH',
    kind: 'high-risk',
    description: 'Respiratory rate above the age-band limit',
    evaluate: (c) => {
      const l = limitsFor(c);
      return c.respRate !== undefined && c.respRate > l.respRate.high
        ? fire(
            `RR ${String(c.respRate)}/min (> ${String(l.respRate.high)} for ${l.label}) → high-risk vital sign`,
            'respRate',
            'ageYears',
          )
        : null;
    },
  },
  {
    id: 'NEURO-ALTERED',
    kind: 'high-risk',
    description: 'Responds only to voice or pain',
    evaluate: (c) =>
      c.responsiveness === 'voice' || c.responsiveness === 'pain'
        ? fire(`Responds to ${c.responsiveness} only → altered mental status`, 'responsiveness')
        : null,
  },
  {
    id: 'HIGHRISK-CHEST-PAIN-ADULT',
    kind: 'high-risk',
    description: 'Chest pain in an adult',
    evaluate: (c) =>
      c.chestPain === true && c.ageYears !== undefined && c.ageYears >= 18
        ? fire(`Chest pain, age ${formatAge(c.ageYears)} → high-risk presentation`, 'chestPain', 'ageYears')
        : null,
  },
  {
    id: 'HIGHRISK-NEURO-DEFICIT',
    kind: 'high-risk',
    description: 'New focal neurological deficit',
    evaluate: (c) =>
      c.neuroDeficit === true
        ? fire('New weakness, facial droop or speech difficulty → time-critical presentation', 'neuroDeficit')
        : null,
  },
  {
    id: 'PAED-INFANT-FEVER',
    kind: 'high-risk',
    description: 'Fever in an infant under 3 months',
    evaluate: (c) =>
      c.ageYears !== undefined && c.ageYears < 0.25 && c.temperatureC !== undefined && c.temperatureC >= 38
        ? fire(
            `Temperature ${c.temperatureC.toFixed(1)} °C at age ${formatAge(c.ageYears)} → high-risk infant fever`,
            'temperatureC',
            'ageYears',
          )
        : null,
  },
  {
    id: 'ADV-DANGER-ZONE-HR',
    kind: 'advisory',
    description: 'Heart rate in the danger zone for the age band',
    evaluate: (c) => {
      const l = limitsFor(c);
      return c.heartRate !== undefined && c.heartRate > l.heartRate.danger && c.heartRate <= l.heartRate.high
        ? fire(
            `HR ${String(c.heartRate)}/min (> ${String(l.heartRate.danger)} for ${l.label}) → danger zone, consider ESI 2`,
            'heartRate',
            'ageYears',
          )
        : null;
    },
  },
  {
    id: 'ADV-DANGER-ZONE-RR',
    kind: 'advisory',
    description: 'Respiratory rate in the danger zone for the age band',
    evaluate: (c) => {
      const l = limitsFor(c);
      return c.respRate !== undefined && c.respRate > l.respRate.danger && c.respRate <= l.respRate.high
        ? fire(
            `RR ${String(c.respRate)}/min (> ${String(l.respRate.danger)} for ${l.label}) → danger zone, consider ESI 2`,
            'respRate',
            'ageYears',
          )
        : null;
    },
  },
  {
    id: 'ADV-SPO2-BORDERLINE',
    kind: 'advisory',
    description: `SpO₂ ${String(SPO2_CRITICAL)} to ${String(SPO2_DANGER - 1)}%`,
    evaluate: (c) =>
      c.spo2 !== undefined && c.spo2 >= SPO2_CRITICAL && c.spo2 < SPO2_DANGER
        ? fire(`SpO₂ ${String(c.spo2)}% (< ${String(SPO2_DANGER)}%) → danger zone, consider ESI 2`, 'spo2')
        : null,
  },
  {
    id: 'ADV-SEVERE-PAIN',
    kind: 'advisory',
    description: 'Severe pain (7 or more out of 10)',
    evaluate: (c) =>
      c.painScore !== undefined && c.painScore >= 7
        ? fire(`Pain ${String(c.painScore)}/10 → severe pain, consider ESI 2`, 'painScore')
        : null,
  },
  {
    id: 'ADV-TEMPERATURE',
    kind: 'advisory',
    description: 'Temperature 40 °C or above, or below 35 °C',
    evaluate: (c) =>
      c.temperatureC !== undefined && (c.temperatureC >= 40 || c.temperatureC < 35)
        ? fire(`Temperature ${c.temperatureC.toFixed(1)} °C → outside safe range, reassess`, 'temperatureC')
        : null,
  },
];

/** Runs every rule against the case. Order: critical, high-risk, advisory. */
export function evaluateRules(c: TriageCase, rules: readonly RuleDefinition[] = TRIAGE_RULES): FiredRule[] {
  const fired: FiredRule[] = [];
  for (const rule of rules) {
    const hit = rule.evaluate(c);
    if (hit) fired.push({ id: rule.id, kind: rule.kind, level: LEVEL[rule.kind], ...hit });
  }
  const order: Record<RuleKind, number> = { critical: 0, 'high-risk': 1, advisory: 2 };
  return fired.sort((a, b) => order[a.kind] - order[b.kind]);
}

/** Most urgent level forced by rules, or null when no forcing rule fired. */
export function ruleLevel(fired: readonly FiredRule[]): EsiLevel | null {
  let level: EsiLevel | null = null;
  for (const r of fired) {
    if (r.level !== null && (level === null || r.level < level)) level = r.level;
  }
  return level;
}

/** True when any rule forces ESI 1 or 2: the UI shows the "Immediate attention" alert. */
export function needsImmediateAttention(fired: readonly FiredRule[]): boolean {
  return ruleLevel(fired) !== null;
}
