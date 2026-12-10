import { z } from 'zod';
import type { Department, HospitalDirectory, LabReport } from './data';

export const PATIENT_INTENTS = [
  'greeting',
  'help',
  'list-reports',
  'open-report',
  'find-care',
  'appointments',
  'book-appointment',
  'message-doctor',
  'opening-hours',
  'visit-prep',
  'medical-advice',
  'out-of-scope',
] as const;
export const PatientIntentIdSchema = z.enum(PATIENT_INTENTS);
export type PatientIntentId = z.infer<typeof PatientIntentIdSchema>;

/** Structured output for intent classification (model or deterministic router). */
export const PatientIntentSchema = z
  .object({
    intent: PatientIntentIdSchema,
    reportId: z.string().max(40).nullable(),
    careQuery: z.string().max(200).nullable(),
  })
  .strict();
export type PatientIntent = z.infer<typeof PatientIntentSchema>;

const MEDICAL_ADVICE =
  /\b(?:what (?:does|do|is|are) (?:this|that|it|these|my|the)\b.*\bmean|is (?:this|that|it|my\b.*?) (?:normal|bad|serious|dangerous|ok|okay|good|high|low|too)|should i (?:take|stop|worry|be worried|be concerned|change)|(?:interpret|explain) (?:my|the|this|these)|diagnos\w*|what(?:'s| is) wrong with me|what (?:do|could|might) i have|am i (?:sick|ill|ok|okay)|medication|medicine|dose|dosage|pills?|tablets?|prescri\w*|cure|remed(?:y|ies)|how (?:do|can|should) i treat)\b/i;
const BOOK = /\b(?:book|schedule|make an appointment|reschedule|new appointment|see a doctor soon)\b/i;
const MESSAGE = /\b(?:message|contact|write to|email|ask (?:my|the) doctor|send .*(?:doctor|dr))\b/i;
const REPORTS = /\b(?:reports?|results?|labs?|lab tests?|blood tests?|tests?)\b/i;
const APPOINTMENTS =
  /\b(?:appointments?|next visit|my visit|when (?:is|am) i (?:seeing|due)|when do i see)\b/i;
const HOURS =
  /\b(?:opening hours|open hours|hours|when (?:are you|is the hospital|is it) open|visiting|open on|closed)\b/i;
const PREP =
  /\b(?:prepare|preparation|what (?:should|do) i bring|bring with me|before my (?:visit|appointment)|checklist)\b/i;
const FIND_CARE =
  /\b(?:which|what) (?:doctor|department|specialist|clinic)\b|\bwho (?:should|can|do) i see\b|\bwhere (?:should|do|can) i go\b|\bspecialist\b|\bsee (?:a|the) doctor (?:for|about)\b/i;
const GREETING = /^(?:hi|hello|hey|good (?:morning|afternoon|evening)|hallo|guten tag|salam|assalam\w*)\b/i;
const HELP = /\b(?:help|what can you do|how does this work|options|menu)\b/i;

export type ReportRef = Pick<LabReport, 'id' | 'title' | 'keywords'>;

export function matchReport<R extends ReportRef>(text: string, reports: readonly R[]): R | undefined {
  const t = text.toLowerCase();
  return reports.find((r) => r.title.toLowerCase() === t.trim() || r.keywords.some((k) => t.includes(k)));
}

export function matchDepartment(text: string, directory: HospitalDirectory): Department | undefined {
  const t = text.toLowerCase();
  return directory.departments.find(
    (d) => t.includes(d.name.toLowerCase()) || d.keywords.some((k) => new RegExp(`\\b${k}\\b`, 'i').test(t)),
  );
}

/**
 * Deterministic intent router used by the mock provider and as the safety net in real mode.
 * Requests for medical advice are recognised first so they can never be routed elsewhere.
 */
export function routeIntent(
  text: string,
  ctx: { reports: readonly ReportRef[]; directory: HospitalDirectory },
): PatientIntent {
  const t = text.trim();
  const none = { reportId: null, careQuery: null };
  if (MEDICAL_ADVICE.test(t)) return { intent: 'medical-advice', ...none };
  if (BOOK.test(t)) return { intent: 'book-appointment', ...none };
  if (MESSAGE.test(t)) return { intent: 'message-doctor', ...none };
  if (PREP.test(t)) return { intent: 'visit-prep', ...none };
  const report = matchReport(t, ctx.reports);
  if (report) return { intent: 'open-report', reportId: report.id, careQuery: null };
  if (REPORTS.test(t)) return { intent: 'list-reports', ...none };
  if (APPOINTMENTS.test(t)) return { intent: 'appointments', ...none };
  if (HOURS.test(t)) return { intent: 'opening-hours', ...none };
  if (FIND_CARE.test(t) || matchDepartment(t, ctx.directory))
    return { intent: 'find-care', reportId: null, careQuery: t };
  if (GREETING.test(t)) return { intent: 'greeting', ...none };
  if (HELP.test(t)) return { intent: 'help', ...none };
  return { intent: 'out-of-scope', ...none };
}

/** True when the deterministic router sees a request for medical advice. Used to overrule a model. */
export function isMedicalAdviceRequest(text: string): boolean {
  return MEDICAL_ADVICE.test(text);
}
