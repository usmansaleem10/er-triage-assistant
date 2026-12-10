export const CLASS_NAME_SLOTS = [
  'root',
  'header',
  'modeSwitcher',
  'banner',
  'chat',
  'messageList',
  'message',
  'userMessage',
  'assistantMessage',
  'composer',
  'quickReplies',
  'casePanel',
  'esiBadge',
  'alert',
  'card',
] as const;

export type ClassNameSlot = (typeof CLASS_NAME_SLOTS)[number];
/** Extra classes per slot, appended to the built-in ones. */
export type TriageClassNames = Partial<Record<ClassNameSlot, string>>;
