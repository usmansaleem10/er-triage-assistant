import type { SlotId, TriageCase } from './case';

export function formatAge(years: number): string {
  if (years < 1 / 12) {
    const days = Math.max(0, Math.round(years * 365));
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  if (years < 2) {
    const months = Math.round(years * 12);
    return `${months} month${months === 1 ? '' : 's'}`;
  }
  return `${Math.floor(years)} years`;
}

const LABELS: Record<string, string> = {
  normal: 'normal',
  'increased-effort': 'increased effort',
  'severe-distress': 'severe distress',
  'not-breathing': 'not breathing',
  alert: 'alert',
  voice: 'responds to voice',
  pain: 'responds to pain',
  unresponsive: 'unresponsive',
  none: 'none',
  one: 'one',
  many: 'two or more',
};

/** Human-readable value for a slot, or undefined when not filled. */
export function formatSlotValue(c: TriageCase, slot: SlotId): string | undefined {
  const v = c[slot];
  if (v === undefined) return undefined;
  switch (slot) {
    case 'ageYears':
      return formatAge(v as number);
    case 'spo2':
      return `${String(v)}%`;
    case 'heartRate':
    case 'respRate':
      return `${String(v)}/min`;
    case 'systolicBp':
      return `${String(v)} mmHg`;
    case 'temperatureC':
      return `${(v as number).toFixed(1)} °C`;
    case 'painScore':
      return `${String(v)}/10`;
    default:
      if (typeof v === 'boolean') return v ? 'yes' : 'no';
      if (typeof v === 'string') return LABELS[v] ?? v;
      return String(v);
  }
}
