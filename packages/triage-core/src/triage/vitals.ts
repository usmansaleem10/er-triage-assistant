import type { SlotId, TriageCase } from './case';

export type AgeBand = 'infant' | 'toddler' | 'child' | 'adult';

export interface VitalLimits {
  readonly band: AgeBand;
  readonly label: string;
  /** Values strictly below `low` or above `high` are critical. */
  readonly heartRate: { readonly low: number; readonly high: number; readonly danger: number };
  readonly respRate: { readonly low: number; readonly high: number; readonly danger: number };
  readonly systolicBpLow: number;
}

/**
 * Simplified, illustrative vital-sign limits by age band. Critical limits force ESI 1 or 2;
 * "danger" thresholds only raise an advisory to consider ESI 2. These are teaching values for
 * a demo, not validated clinical cut-offs.
 */
export const VITAL_LIMITS: Readonly<Record<AgeBand, VitalLimits>> = {
  infant: {
    band: 'infant',
    label: 'under 1 year',
    heartRate: { low: 90, high: 200, danger: 180 },
    respRate: { low: 20, high: 60, danger: 50 },
    systolicBpLow: 70,
  },
  toddler: {
    band: 'toddler',
    label: '1 to 4 years',
    heartRate: { low: 70, high: 180, danger: 160 },
    respRate: { low: 16, high: 50, danger: 40 },
    systolicBpLow: 75,
  },
  child: {
    band: 'child',
    label: '5 to 11 years',
    heartRate: { low: 60, high: 160, danger: 140 },
    respRate: { low: 12, high: 40, danger: 30 },
    systolicBpLow: 80,
  },
  adult: {
    band: 'adult',
    label: '12 years and over',
    heartRate: { low: 40, high: 150, danger: 100 },
    respRate: { low: 8, high: 30, danger: 20 },
    systolicBpLow: 90,
  },
};

export const SPO2_CRITICAL = 90;
export const SPO2_SEVERE = 85;
export const SPO2_DANGER = 92;

export function ageBand(ageYears: number | undefined): AgeBand {
  if (ageYears === undefined || ageYears >= 12) return 'adult';
  if (ageYears < 1) return 'infant';
  if (ageYears < 5) return 'toddler';
  return 'child';
}

export function limitsFor(c: TriageCase): VitalLimits {
  return VITAL_LIMITS[ageBand(c.ageYears)];
}

export type VitalStatus = 'critical' | 'warning' | 'normal' | 'missing';

/** Classifies a vital sign for display (out-of-range highlighting). */
export function vitalStatus(c: TriageCase, slot: SlotId): VitalStatus {
  const value = c[slot];
  if (typeof value !== 'number') return 'missing';
  const l = limitsFor(c);
  switch (slot) {
    case 'spo2':
      return value < SPO2_CRITICAL ? 'critical' : value < SPO2_DANGER ? 'warning' : 'normal';
    case 'heartRate':
      return value < l.heartRate.low || value > l.heartRate.high
        ? 'critical'
        : value > l.heartRate.danger
          ? 'warning'
          : 'normal';
    case 'respRate':
      return value < l.respRate.low || value > l.respRate.high
        ? 'critical'
        : value > l.respRate.danger
          ? 'warning'
          : 'normal';
    case 'systolicBp':
      return value < l.systolicBpLow ? 'critical' : 'normal';
    case 'temperatureC':
      return value >= 40 || value < 35 ? 'warning' : 'normal';
    case 'gcs':
      return value <= 8 ? 'critical' : value < 15 ? 'warning' : 'normal';
    case 'painScore':
      return value >= 7 ? 'warning' : 'normal';
    default:
      return 'normal';
  }
}
