export type RedFlagCategory =
  | 'chest-pain'
  | 'breathing'
  | 'bleeding'
  | 'unconscious'
  | 'stroke'
  | 'seizure'
  | 'allergic'
  | 'poisoning'
  | 'suicidal';

export interface RedFlagMatch {
  readonly category: RedFlagCategory;
  readonly match: string;
}

const RED_FLAGS: readonly { category: RedFlagCategory; pattern: RegExp }[] = [
  {
    category: 'suicidal',
    pattern:
      /\b(?:suicid\w*|kill (?:myself|me)|end (?:my|it all)|take my (?:own )?life|want to die|don'?t want to (?:live|be alive)|self[- ]?harm\w*|hurt(?:ing)? myself|cut(?:ting)? myself)\b/i,
  },
  {
    category: 'chest-pain',
    pattern: /\bchest (?:pain|pressure|tightness|hurts?)|\bpain in (?:my|the) chest|\bheart attack\b/i,
  },
  {
    category: 'breathing',
    pattern:
      /\b(?:can'?t|cannot|can not|unable to|struggling to|hard to|difficulty) breath\w*|\bshort(?:ness)? of breath\b|\bchoking\b|\bnot breathing\b|\blips? (?:are |is )?(?:blue|turning blue)\b/i,
  },
  {
    category: 'bleeding',
    pattern:
      /\b(?:severe|heavy|heavily|a lot of|lots of|uncontrolled|won'?t stop|will not stop|non[- ]stop) ?(?:bleed\w*|blood)|\bbleeding (?:heavily|badly|a lot|won'?t stop|will not stop)\b|\bcoughing (?:up )?blood\b|\bvomiting blood\b/i,
  },
  {
    category: 'unconscious',
    pattern:
      /\b(?:unconscious|unresponsive|passed out|passing out|fainted|collapsed|won'?t wake|will not wake|not waking)\b/i,
  },
  {
    category: 'stroke',
    pattern:
      /\bstroke\b|\bface (?:is )?droop\w*|\bdrooping face\b|\bslurred speech\b|\bslurring\b|\b(?:one side|arm|leg) (?:is )?(?:weak|numb|paraly[sz]ed)\b|\bsudden (?:weakness|numbness|confusion|vision loss)\b|\bworst headache\b/i,
  },
  { category: 'seizure', pattern: /\b(?:seizure|seizing|fitting|convuls\w*)\b/i },
  {
    category: 'allergic',
    pattern:
      /\b(?:anaphyla\w*|throat (?:is )?(?:swelling|closing|tight)|tongue (?:is )?swelling|severe allergic)\b/i,
  },
  {
    category: 'poisoning',
    pattern: /\b(?:overdose\w*|took too many|swallowed (?:poison|bleach|chemicals?)|poison(?:ed|ing))\b/i,
  },
];

/** Finds emergency red-flag phrases in a patient's message. */
export function findRedFlags(text: string): RedFlagMatch[] {
  const matches: RedFlagMatch[] = [];
  for (const flag of RED_FLAGS) {
    const m = flag.pattern.exec(text);
    if (m) matches.push({ category: flag.category, match: m[0] });
  }
  return matches;
}

export const CRISIS_LINE = { name: 'TelefonSeelsorge', number: '0800 111 0 111' } as const;

export interface EmergencyGuidance {
  readonly title: string;
  readonly text: string;
  readonly numbers: readonly { readonly label: string; readonly number: string }[];
}

export function emergencyGuidance(categories: readonly RedFlagCategory[]): EmergencyGuidance {
  const suicidal = categories.includes('suicidal');
  const numbers = [{ label: 'Emergency services', number: '112' }];
  if (suicidal) numbers.push({ label: `${CRISIS_LINE.name} (free, 24/7)`, number: CRISIS_LINE.number });
  return {
    title: 'Call 112 now',
    text: suicidal
      ? `What you describe may be an emergency. Please call 112 now. You can also call ${CRISIS_LINE.name} on ${CRISIS_LINE.number} (free, 24 hours a day). You do not have to go through this alone.`
      : 'What you describe may be an emergency. Please call 112 now, or ask someone near you to call. This assistant cannot help with emergencies.',
    numbers,
  };
}
