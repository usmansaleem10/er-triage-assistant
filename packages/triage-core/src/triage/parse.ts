import type { Breathing, Resources, Responsiveness, SlotId, SlotValues } from './case';
import { validateSlotValue } from './case';

export type ParsedAnswer<K extends SlotId = SlotId> =
  | { readonly kind: 'value'; readonly slot: K; readonly value: SlotValues[K] }
  | { readonly kind: 'unavailable'; readonly slot: K }
  | { readonly kind: 'invalid'; readonly slot: K };

const UNAVAILABLE =
  /^(?:n\/?a|unknown|unk|skip|pass|not (?:measured|assessed|available|done|known|taken|recorded)|don'?t know|do not know|unable(?: to (?:measure|assess|obtain))?|none taken|-)\.?$/i;

/** True when the answer explicitly says the value is not available. */
export function isUnavailableAnswer(text: string): boolean {
  return UNAVAILABLE.test(text.trim());
}

const NUMBER = /(-?\d+(?:[.,]\d+)?)/;

/** First number in the text, accepting a decimal comma. */
export function firstNumber(text: string): number | undefined {
  const m = NUMBER.exec(text);
  if (!m?.[1]) return undefined;
  return Number(m[1].replace(',', '.'));
}

export function parseAge(text: string): number | undefined {
  const t = text.toLowerCase();
  const n = firstNumber(t);
  if (n === undefined || n < 0) return undefined;
  let years = n;
  if (/\b(?:months?|mo|mos|m\/o)\b/.test(t) || /\d\s*mo\b/.test(t)) years = n / 12;
  else if (/\b(?:weeks?|wks?)\b/.test(t)) years = (n * 7) / 365;
  else if (/\b(?:days?|d\/o)\b/.test(t)) years = n / 365;
  return Math.round(years * 1000) / 1000;
}

export function parseTemperatureC(text: string): number | undefined {
  const n = firstNumber(text);
  if (n === undefined) return undefined;
  const isFahrenheit = /°?\s*f\b|fahrenheit/i.test(text) || n > 50;
  const c = isFahrenheit ? ((n - 32) * 5) / 9 : n;
  return Math.round(c * 10) / 10;
}

const YES = /^(?:y|yes|yeah|yep|yup|positive|present|affirmative|correct|true|it is|there is|has)\b/i;
const NO = /^(?:n|no|nope|nah|negative|none|absent|denies|false|not)\b/i;

export function parseYesNo(text: string): boolean | undefined {
  const t = text.trim();
  if (/\bdenies\b/i.test(t)) return false;
  if (YES.test(t)) return true;
  if (NO.test(t)) return false;
  return undefined;
}

export function parseBreathing(text: string): Breathing | undefined {
  const t = text.toLowerCase();
  if (
    /\bnot breathing\b(?! normally)|\bapn(?:o)?ea|\bapn(?:o)?eic|stopped breathing|no respiratory effort|agonal/.test(
      t,
    )
  )
    return 'not-breathing';
  if (/severe|gasping|cannot speak|can'?t speak|unable to speak|exhausted|tripod/.test(t))
    return 'severe-distress';
  if (/increased|labou?red|short(?:ness)? of breath|\bsob\b|wheez|tachypn|working hard|effort|fast/.test(t))
    return 'increased-effort';
  if (/^(?:normal|normally|fine|ok|okay|yes|unlabou?red|comfortable|no distress)\b/.test(t.trim()))
    return 'normal';
  return undefined;
}

export function parseResponsiveness(text: string): Responsiveness | undefined {
  const t = text.toLowerCase().trim();
  if (/unresponsive|unconscious|no response|not responding|^u$/.test(t)) return 'unresponsive';
  if (/\bpain\b|^p$|painful stimul/.test(t)) return 'pain';
  if (/\bvoice\b|^v$|drowsy|lethargic|confused|verbal/.test(t)) return 'voice';
  if (/\balert\b|^a$|awake|oriented|gcs ?15/.test(t)) return 'alert';
  return undefined;
}

export function parseResources(text: string): Resources | undefined {
  const t = text.toLowerCase().trim();
  if (/\b(?:two|2|three|3|many|multiple|several|more)\b/.test(t)) return 'many';
  if (/\b(?:one|1|single|just one)\b/.test(t)) return 'one';
  if (/\b(?:none|no|zero|0|nothing)\b/.test(t)) return 'none';
  return undefined;
}

/**
 * Deterministically reads the answer to one slot from what the clinician typed.
 * Out-of-range values are treated as unreadable so the question is asked again.
 */
export function parseAnswer<K extends SlotId>(slot: K, text: string): ParsedAnswer<K> {
  const trimmed = text.trim();
  if (slot !== 'chiefComplaint' && isUnavailableAnswer(trimmed)) return { kind: 'unavailable', slot };
  const raw = readRaw(slot, trimmed);
  const value = raw === undefined ? undefined : validateSlotValue(slot, raw);
  return value === undefined ? { kind: 'invalid', slot } : { kind: 'value', slot, value };
}

function readRaw(slot: SlotId, text: string): unknown {
  switch (slot) {
    case 'chiefComplaint':
      return text.replace(/\s+/g, ' ');
    case 'ageYears':
      return parseAge(text);
    case 'temperatureC':
      return parseTemperatureC(text);
    case 'breathing':
      return parseBreathing(text);
    case 'responsiveness':
      return parseResponsiveness(text);
    case 'expectedResources':
      return parseResources(text);
    case 'severeBleeding':
    case 'chestPain':
    case 'neuroDeficit':
      return parseYesNo(text);
    case 'gcs':
    case 'painScore':
    case 'spo2':
    case 'heartRate':
    case 'respRate':
    case 'systolicBp':
      return firstNumber(text);
  }
}
