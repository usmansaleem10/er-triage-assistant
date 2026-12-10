import type { TriageCase } from './case';
import { validateSlotValue } from './case';
import { parseAge } from './parse';

/**
 * Pulls obvious structured facts out of a free-text presentation such as
 * "58 y/o, chest pain, sats 88%, HR 120". Used by the mock provider to imitate model extraction.
 * Only returns values that pass slot validation.
 */
export function extractFromFreeText(text: string): Partial<Omit<TriageCase, 'unavailable'>> {
  const t = text.toLowerCase();
  const out: Partial<Omit<TriageCase, 'unavailable'>> = {};
  const age = /(\d+(?:\.\d+)?)\s*(?:-|\s)?(years?|yrs?|y\/?o|yo|months?|mo|weeks?|wks?|days?)\b/.exec(t);
  if (age) {
    const v = validateSlotValue('ageYears', parseAge(age[0]));
    if (v !== undefined) out.ageYears = v;
  }
  const spo2 = /(?:spo2|sp02|sats?|saturation|o2 sat)\D{0,6}(\d{2,3})/.exec(t);
  if (spo2) assign(out, 'spo2', Number(spo2[1]));
  const hr = /(?:\bhr\b|heart rate|pulse)\D{0,6}(\d{2,3})/.exec(t);
  if (hr) assign(out, 'heartRate', Number(hr[1]));
  const rr = /(?:\brr\b|resp(?:iratory)? rate)\D{0,6}(\d{1,3})/.exec(t);
  if (rr) assign(out, 'respRate', Number(rr[1]));
  const bp = /(?:\bbp\b|blood pressure)\D{0,6}(\d{2,3})\s*\/\s*\d{2,3}/.exec(t);
  if (bp) assign(out, 'systolicBp', Number(bp[1]));
  if (/chest (?:pain|pressure|tightness)/.test(t) && !/no chest pain|denies chest pain/.test(t))
    out.chestPain = true;
  if (/\bnot breathing\b(?! normally)|\bapn(?:o)?eic\b/.test(t)) out.breathing = 'not-breathing';
  if (/\bunresponsive\b|\bunconscious\b/.test(t)) out.responsiveness = 'unresponsive';
  return out;
}

function assign(
  out: Partial<Omit<TriageCase, 'unavailable'>>,
  slot: 'spo2' | 'heartRate' | 'respRate' | 'systolicBp',
  value: number,
): void {
  const v = validateSlotValue(slot, value);
  if (v !== undefined) out[slot] = v;
}
