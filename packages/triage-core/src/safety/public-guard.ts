export const EMERGENCY_NUMBER = '112';

export const PUBLIC_EMERGENCY_GUIDANCE =
  'This tool is for trained emergency staff only and cannot help you directly. If you or someone near you needs urgent help, call 112 now.';

const FIRST_PERSON = /\b(?:i|i'm|im|i am|i've|ive|i have|me|my|myself)\b/i;
const SELF_HEALTH =
  /\b(?:i|i'm|im|i am|i've|ive|i have|my|me)\b[^.?!]{0,40}\b(?:pain|hurts?|hurting|ache|aching|bleeding|breathe|breathing|dizzy|faint|sick|ill|fever|vomit\w*|injur\w*|swollen|chest|heart|head|stomach|feel|feeling|symptoms?|emergency|dying|overdose|took)\b/i;
const SEEKING_HELP =
  /\b(?:should i|do i need|what should i do|help me|am i (?:ok|okay|dying|having)|can you help me|is it serious)\b/i;
/** Staff phrasing that refers to someone else. */
const THIRD_PERSON =
  /\b(?:patient|pt|he|she|they|him|her|his|their|child|baby|infant|toddler|man|woman|boy|girl|male|female|resident|mother|father|son|daughter|y\/o|yo)\b/i;

/**
 * Heuristic check for a member of the public describing their own symptoms. The staff modes answer
 * such messages only with emergency-number guidance.
 */
export function looksLikePublicSelfReport(text: string): boolean {
  const t = text.trim();
  if (t.length < 6 || !FIRST_PERSON.test(t)) return false;
  if (THIRD_PERSON.test(t)) return false;
  return SELF_HEALTH.test(t) || SEEKING_HELP.test(t);
}
