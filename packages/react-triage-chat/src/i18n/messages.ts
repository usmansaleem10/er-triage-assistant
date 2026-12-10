import type { EsiLevel, OverrideError } from '@usmansaleem10/triage-core';

/** Every UI string. Pass a partial object through the `messages` prop to translate or reword. */
export const enMessages = {
  title: 'ER triage assistant',
  modeSwitcherLabel: 'Assistant mode',
  audience: { staff: 'Staff', public: 'Public' },
  provider: {
    mock: 'Mock mode',
    remote: 'Live model',
    mockTooltip: 'Offline, deterministic provider. No text leaves this machine.',
    remoteTooltip: 'Model: {model}. Rules and safety filters still apply.',
    unknown: 'Connecting…',
  },
  newCase: 'New case',
  newCaseTooltip: 'Clear this conversation and start again',
  chatLogLabel: 'Conversation',
  composerLabel: 'Message',
  composerPlaceholder: 'Type an answer…',
  composerHint: 'Enter to send, Shift+Enter for a new line',
  patientComposerPlaceholder: 'Ask about reports, appointments or departments…',
  send: 'Send',
  typing: 'Assistant is typing',
  quickRepliesLabel: 'Suggested answers',
  numberLabel: '{label} ({unit})',
  numberSubmit: 'Enter value',
  editAnswer: 'Edit answer',
  saveEdit: 'Save',
  cancelEdit: 'Cancel',
  edited: 'edited',
  you: 'You',
  assistant: 'Assistant',
  casePanel: {
    title: 'Case',
    progress: '{done} of {total} answered',
    proposal: 'Proposed acuity',
    vitals: 'Vital signs',
    checklist: 'Checklist',
    rules: 'Rules fired',
    advisory: 'Advisory',
    noRules: 'No rules fired yet.',
    missing: 'Missing',
    unavailable: 'Not available',
    pending: 'A proposal appears when the case is complete or a high-acuity rule fires.',
    notes: 'Notes',
    vitalStatus: {
      critical: 'Critical',
      warning: 'Out of range',
      normal: 'In range',
      missing: 'Not recorded',
    },
  },
  esi: {
    label: 'ESI {level}',
    names: {
      1: 'Immediate life-saving intervention',
      2: 'High risk, must not wait',
      3: 'Stable, two or more resources',
      4: 'Stable, one resource',
      5: 'Stable, no resources',
    } satisfies Record<EsiLevel, string>,
    why: 'Why',
    source: { rule: 'Rule', resources: 'Resources', model: 'Model', policy: 'Policy' },
    effect: {
      raised: 'Model raised acuity above the rules',
      held: 'Model suggested a lower level; held by the rules',
      agreed: 'Model agrees with the rules',
      none: 'Rules only',
    },
  },
  alert: {
    title: 'Immediate attention',
    body: 'High-acuity criteria met. Proposed ESI {level}.',
  },
  decision: {
    confirm: 'Confirm ESI {level}',
    override: 'Override',
    confirmed: 'Confirmed: ESI {level}',
    overridden: 'Overridden: ESI {from} → ESI {level}',
    stale: 'The case changed after your decision. Review the proposal again.',
  },
  overrideDialog: {
    title: 'Override proposed ESI',
    description:
      'Choose the level you are assigning. A reason is required and is added to the handover note.',
    level: 'New ESI level',
    reason: 'Reason',
    reasonPlaceholder: 'Clinical reason for the override',
    submit: 'Save override',
    cancel: 'Cancel',
    lessUrgent: 'This is less urgent than the rule-derived ESI {level}. Make sure the reason explains why.',
    errors: {
      'reason-required': 'Enter a reason for the override.',
      'reason-too-short': 'The reason must be at least {min} characters.',
      'same-level': 'Choose a level different from the proposal.',
    } satisfies Record<OverrideError, string>,
  },
  handover: {
    copy: 'Copy handover note',
    copied: 'Handover note copied',
    failed: 'Could not copy automatically. The note is shown below.',
  },
  error: 'Something went wrong: {message}',
  voice: {
    talk: 'Talk',
    stop: 'Stop',
    talkTooltip: 'Push to talk (hold Space)',
    listening: 'Listening…',
    unsupported:
      'Voice input is not supported in this browser. Use the text box instead (Chrome, Edge and Safari support it).',
    speakReplies: 'Speak replies',
    transcriptHint: 'Check and edit the transcript, then send.',
    error: 'Voice input stopped: {error}',
  },
  patient: {
    signInTitle: 'Sign in',
    signInDescription: 'This demo uses one synthetic patient. No real data.',
    signInButton: 'Continue as the demo patient',
    signOut: 'Sign out',
    signedInAs: 'Signed in as {name}',
    authNote: 'Demo sign-in only. Real use needs authentication, consent and safeguards for health data.',
    reports: 'Lab reports',
    appointments: 'Upcoming appointments',
    test: 'Test',
    result: 'Result',
    reference: 'Reference range',
    status: { final: 'Final', preliminary: 'Preliminary' },
    collected: 'Collected {date}',
    orderedBy: 'Ordered by {name}',
    doctors: 'Doctors',
    location: 'Location',
    phone: 'Phone',
    hours: 'Hours',
    open: 'Open',
    emergencyStopped: 'This conversation is paused. When you are safe, you can start over.',
    startOver: 'Start over',
    quickActions: 'Quick actions',
  },
};

type Widen<T> = T extends string ? string : { [K in keyof T]: Widen<T[K]> };
export type TriageMessages = Widen<typeof enMessages>;
export type DeepPartial<T> = { [K in keyof T]?: T[K] extends string ? string : DeepPartial<T[K]> };
export type PartialMessages = DeepPartial<TriageMessages>;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Deep-merges partial messages over the English defaults. */
export function mergeMessages(
  partial: PartialMessages | undefined,
  base: TriageMessages = enMessages,
): TriageMessages {
  if (!partial) return base;
  const merge = (a: Record<string, unknown>, b: Record<string, unknown>): Record<string, unknown> => {
    const out: Record<string, unknown> = { ...a };
    for (const [key, value] of Object.entries(b)) {
      const current = a[key];
      out[key] = isObject(value) && isObject(current) ? merge(current, value) : (value ?? current);
    }
    return out;
  };
  return merge(base, partial) as unknown as TriageMessages;
}

/** Replaces {name} placeholders. */
export function format(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}
