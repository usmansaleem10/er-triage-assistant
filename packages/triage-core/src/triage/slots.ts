import type { SlotId, TriageCase } from './case';

export type SlotKind = 'text' | 'number' | 'boolean' | 'choice';
export type SlotGroup = 'presentation' | 'abc' | 'vitals' | 'disposition';

export interface QuickReply {
  /** Text sent as the answer when the chip is chosen. */
  readonly value: string;
  readonly label: string;
}

export interface SlotDefinition {
  readonly id: SlotId;
  readonly label: string;
  readonly question: string;
  readonly kind: SlotKind;
  readonly group: SlotGroup;
  readonly unit?: string;
  /** Inclusive input bounds for numeric slots, used by inline numeric inputs. */
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly quickReplies: readonly QuickReply[];
  /** Hint shown when the answer could not be read. */
  readonly hint: string;
  /** Whether the slot needs asking for this case. Defaults to always. */
  readonly applies?: (c: TriageCase) => boolean;
  /** If true, the case can be proposed without this slot. */
  readonly optional?: boolean;
}

const YES_NO: readonly QuickReply[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
];
const NOT_MEASURED: QuickReply = { value: 'not measured', label: 'Not measured' };

export const TRIAGE_SLOTS: readonly SlotDefinition[] = [
  {
    id: 'chiefComplaint',
    label: 'Presenting complaint',
    question: 'What brings the patient in today?',
    kind: 'text',
    group: 'presentation',
    quickReplies: [
      { value: 'Chest pain', label: 'Chest pain' },
      { value: 'Shortness of breath', label: 'Shortness of breath' },
      { value: 'Fall with injury', label: 'Fall / injury' },
      { value: 'Fever', label: 'Fever' },
      { value: 'Abdominal pain', label: 'Abdominal pain' },
    ],
    hint: 'Describe the main reason for the visit in a few words.',
  },
  {
    id: 'ageYears',
    label: 'Age',
    question: 'How old is the patient? (years, or months for infants)',
    kind: 'number',
    group: 'presentation',
    unit: 'years',
    min: 0,
    max: 120,
    step: 1,
    quickReplies: [
      { value: '6 months', label: '6 months' },
      { value: '4 years', label: '4 years' },
      { value: '35', label: '35' },
      { value: '70', label: '70' },
    ],
    hint: 'Enter an age such as "42", "3 years" or "8 months".',
  },
  {
    id: 'breathing',
    label: 'Breathing',
    question: 'Is the patient breathing normally?',
    kind: 'choice',
    group: 'abc',
    quickReplies: [
      { value: 'normal', label: 'Normal' },
      { value: 'increased effort', label: 'Increased effort' },
      { value: 'severe distress', label: 'Severe distress' },
      { value: 'not breathing', label: 'Not breathing' },
    ],
    hint: 'Choose normal, increased effort, severe distress or not breathing.',
  },
  {
    id: 'responsiveness',
    label: 'Responsiveness (AVPU)',
    question: 'How responsive is the patient? (alert, responds to voice, responds to pain, unresponsive)',
    kind: 'choice',
    group: 'abc',
    quickReplies: [
      { value: 'alert', label: 'Alert' },
      { value: 'voice', label: 'Voice' },
      { value: 'pain', label: 'Pain' },
      { value: 'unresponsive', label: 'Unresponsive' },
    ],
    hint: 'Use AVPU: alert, voice, pain or unresponsive.',
  },
  {
    id: 'gcs',
    label: 'GCS',
    question: 'What is the Glasgow Coma Scale score (3 to 15)?',
    kind: 'number',
    group: 'abc',
    min: 3,
    max: 15,
    step: 1,
    quickReplies: [NOT_MEASURED],
    hint: 'Enter a whole number from 3 to 15, or "not measured".',
    applies: (c) => c.responsiveness !== undefined && c.responsiveness !== 'alert',
    optional: true,
  },
  {
    id: 'severeBleeding',
    label: 'Severe active bleeding',
    question: 'Is there severe, uncontrolled bleeding?',
    kind: 'boolean',
    group: 'abc',
    quickReplies: YES_NO,
    hint: 'Answer yes or no.',
  },
  {
    id: 'chestPain',
    label: 'Chest pain',
    question: 'Any chest pain or chest pressure?',
    kind: 'boolean',
    group: 'presentation',
    quickReplies: YES_NO,
    hint: 'Answer yes or no.',
  },
  {
    id: 'neuroDeficit',
    label: 'New neuro deficit',
    question: 'Any new weakness, facial droop or difficulty speaking?',
    kind: 'boolean',
    group: 'presentation',
    quickReplies: YES_NO,
    hint: 'Answer yes or no.',
  },
  {
    id: 'spo2',
    label: 'SpO₂',
    question: "What's the oxygen saturation (SpO₂ %)?",
    kind: 'number',
    group: 'vitals',
    unit: '%',
    min: 30,
    max: 100,
    step: 1,
    quickReplies: [NOT_MEASURED],
    hint: 'Enter SpO₂ as a percentage, for example 96, or "not measured".',
  },
  {
    id: 'heartRate',
    label: 'Heart rate',
    question: 'Heart rate (beats per minute)?',
    kind: 'number',
    group: 'vitals',
    unit: '/min',
    min: 10,
    max: 300,
    step: 1,
    quickReplies: [NOT_MEASURED],
    hint: 'Enter beats per minute, for example 88, or "not measured".',
  },
  {
    id: 'respRate',
    label: 'Respiratory rate',
    question: 'Respiratory rate (breaths per minute)?',
    kind: 'number',
    group: 'vitals',
    unit: '/min',
    min: 0,
    max: 100,
    step: 1,
    quickReplies: [NOT_MEASURED],
    hint: 'Enter breaths per minute, for example 16, or "not measured".',
  },
  {
    id: 'systolicBp',
    label: 'Systolic BP',
    question: 'Blood pressure? (systolic is enough, for example 120/80 or 120)',
    kind: 'number',
    group: 'vitals',
    unit: 'mmHg',
    min: 30,
    max: 300,
    step: 1,
    quickReplies: [NOT_MEASURED],
    hint: 'Enter blood pressure such as 120/80, or "not measured".',
  },
  {
    id: 'temperatureC',
    label: 'Temperature',
    question: 'Temperature (°C)?',
    kind: 'number',
    group: 'vitals',
    unit: '°C',
    min: 25,
    max: 45,
    step: 0.1,
    quickReplies: [NOT_MEASURED],
    hint: 'Enter a temperature such as 37.2 (°C) or 99.1F, or "not measured".',
  },
  {
    id: 'painScore',
    label: 'Pain score',
    question: 'Pain score from 0 to 10?',
    kind: 'number',
    group: 'vitals',
    unit: '/10',
    min: 0,
    max: 10,
    step: 1,
    quickReplies: [
      { value: '0', label: '0' },
      { value: '3', label: '3' },
      { value: '6', label: '6' },
      { value: '9', label: '9' },
      { value: 'not assessed', label: 'Not assessed' },
    ],
    hint: 'Enter a whole number from 0 to 10.',
  },
  {
    id: 'expectedResources',
    label: 'Expected resources',
    question:
      'How many different resources do you expect the patient to need (for example lab tests, imaging, IV access, a specialist consult or a procedure)?',
    kind: 'choice',
    group: 'disposition',
    quickReplies: [
      { value: 'none', label: 'None' },
      { value: 'one', label: 'One' },
      { value: 'two or more', label: 'Two or more' },
    ],
    hint: 'Choose none, one, or two or more.',
  },
];

export function getSlot(id: SlotId, slots: readonly SlotDefinition[] = TRIAGE_SLOTS): SlotDefinition {
  const slot = slots.find((s) => s.id === id);
  if (!slot) throw new Error(`Unknown slot: ${id}`);
  return slot;
}
