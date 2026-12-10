import type { PatientCard, QuickReply, SlotId } from '@usmansaleem10/triage-core';

export interface ChatMessage {
  readonly id: string;
  readonly role: 'user' | 'assistant';
  readonly text: string;
  readonly streaming?: boolean;
  /** For user answers in the triage engine: which slot the answer filled (enables editing). */
  readonly slot?: SlotId | null;
  readonly edited?: boolean;
  readonly tone?: 'default' | 'alert' | 'emergency' | 'error';
  readonly cards?: readonly PatientCard[];
  readonly quickReplies?: readonly QuickReply[];
  readonly notes?: readonly string[];
}

let counter = 0;
export function nextId(prefix = 'm'): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${String(counter)}`;
}
