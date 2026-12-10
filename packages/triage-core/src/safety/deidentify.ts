export type IdentifierType = 'email' | 'phone' | 'date' | 'id-number' | 'name' | 'address';

export interface DeidentifyResult {
  readonly text: string;
  readonly redactions: Readonly<Partial<Record<IdentifierType, number>>>;
  readonly count: number;
}

const RULES: readonly { type: IdentifierType; pattern: RegExp; replacement: string }[] = [
  { type: 'email', pattern: /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g, replacement: '[email]' },
  {
    type: 'id-number',
    pattern:
      /\b(?:mrn|patient id|pid|id|case|fall|insurance|versicherten(?:nummer)?|kvnr|nhs)(?:\s*(?:no\.?|number|nr\.?|#))?\s*[:#]?\s*[A-Z]?\d[\d-]{3,}\b/gi,
    replacement: '[id]',
  },
  { type: 'id-number', pattern: /\b[A-Z]\d{9}\b/g, replacement: '[id]' },
  {
    type: 'date',
    pattern: /\b(?:\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})|\d{4}-\d{2}-\d{2})\b/g,
    replacement: '[date]',
  },
  {
    type: 'phone',
    pattern: /(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,5}\)?[\s-]?)\d{3,4}[\s-]?\d{3,5}\b/g,
    replacement: '[phone]',
  },
  {
    type: 'address',
    pattern:
      /\b[\p{Lu}][\p{L}-]+(?:straße|strasse|str\.|weg|allee|platz|gasse|damm|ufer| street| st\.| road| rd\.| avenue| ave\.| lane)\s+\d+[a-z]?\b/giu,
    replacement: '[address]',
  },
  {
    type: 'name',
    pattern:
      /\b(?:[Mm]rs?|[Mm]s|[Mm]iss|[Dd]r|[Hh]err|[Ff]rau)\.?\s+[\p{Lu}][\p{L}'-]+(?:\s+[\p{Lu}][\p{L}'-]+)?/gu,
    replacement: '[name]',
  },
  {
    type: 'name',
    pattern:
      /\b(?:(?:my|his|her|their|the patient'?s|patient)\s+name\s+is|name:|named|called)\s+[\p{Lu}][\p{L}'-]+(?:\s+[\p{Lu}][\p{L}'-]+)?/giu,
    replacement: '[name]',
  },
];

/**
 * Removes obvious personal identifiers before text leaves the browser session for a model.
 * Pattern-based and deliberately conservative; it does not replace a proper de-identification
 * service. Clinical numbers such as "BP 120/80" or "SpO2 88%" are kept.
 */
export function deidentify(text: string): DeidentifyResult {
  let out = text;
  const redactions: Partial<Record<IdentifierType, number>> = {};
  let count = 0;
  for (const rule of RULES) {
    out = out.replace(rule.pattern, () => {
      redactions[rule.type] = (redactions[rule.type] ?? 0) + 1;
      count += 1;
      return rule.replacement;
    });
  }
  return { text: out, redactions, count };
}
