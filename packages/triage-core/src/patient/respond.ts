import type { QuickReply } from '../triage/slots';
import type { Appointment, Department, Doctor, HospitalDirectory, LabReport, PatientRecord } from './data';
import type { PatientIntent } from './intents';
import { matchDepartment } from './intents';

export type PatientCard =
  | {
      readonly type: 'report-list';
      readonly reports: readonly Pick<LabReport, 'id' | 'title' | 'collectedOn' | 'status'>[];
    }
  | { readonly type: 'report'; readonly report: LabReport }
  | { readonly type: 'care'; readonly department: Department; readonly doctors: readonly Doctor[] }
  | {
      readonly type: 'appointments';
      readonly appointments: readonly (Appointment & { readonly departmentName: string })[];
    }
  | { readonly type: 'info'; readonly title: string; readonly items: readonly string[] };

export interface PatientReply {
  readonly text: string;
  readonly cards: readonly PatientCard[];
  readonly quickReplies: readonly QuickReply[];
}

export interface PatientContext {
  /** Department from the last report opened or care search, used to prefill a booking. */
  readonly departmentId?: string | undefined;
}

export const RESULTS_DISCLAIMER = 'Your doctor will explain these results.';

const FOLLOW_UP: readonly QuickReply[] = [
  { value: 'Message my doctor', label: 'Message my doctor' },
  { value: 'Book an appointment', label: 'Book an appointment' },
];
const MAIN_MENU: readonly QuickReply[] = [
  { value: 'Show my lab reports', label: 'My lab reports' },
  { value: 'When is my next appointment?', label: 'Next appointment' },
  { value: 'Which department should I see for knee pain?', label: 'Find a department' },
  { value: 'What are the opening hours?', label: 'Opening hours' },
];

export function formatDate(iso: string, withTime = false): string {
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Berlin',
  };
  if (withTime) Object.assign(options, { hour: '2-digit', minute: '2-digit', hour12: false });
  return new Intl.DateTimeFormat('en-GB', options).format(new Date(iso));
}

function departmentName(directory: HospitalDirectory, id: string): string {
  return directory.departments.find((d) => d.id === id)?.name ?? 'the clinic';
}

/** Builds the reply for an intent from templates and data only. No free text from a model. */
export function respondToIntent(input: {
  readonly intent: PatientIntent;
  readonly patient: PatientRecord;
  readonly directory: HospitalDirectory;
  readonly context: PatientContext;
  readonly now: Date;
}): PatientReply & { readonly context: PatientContext } {
  const { intent, patient, directory, context, now } = input;
  switch (intent.intent) {
    case 'greeting':
      return {
        text: `Hello. I can show your lab reports and appointments, help you find the right department and share opening hours.`,
        cards: [],
        quickReplies: MAIN_MENU,
        context,
      };
    case 'help':
      return {
        text: 'You can ask me to show your lab reports, open a report, tell you about your next appointment, find which department to contact, or share opening hours and how to prepare for a visit.',
        cards: [],
        quickReplies: MAIN_MENU,
        context,
      };
    case 'list-reports': {
      const reports = [...patient.reports].sort((a, b) => b.collectedOn.localeCompare(a.collectedOn));
      return {
        text: `You have ${String(reports.length)} lab reports. Choose one to open it.`,
        cards: [
          {
            type: 'report-list',
            reports: reports.map(({ id, title, collectedOn, status }) => ({
              id,
              title,
              collectedOn,
              status,
            })),
          },
        ],
        quickReplies: reports.slice(0, 4).map((r) => ({ value: `Open ${r.title}`, label: r.title })),
        context,
      };
    }
    case 'open-report': {
      const report = patient.reports.find((r) => r.id === intent.reportId);
      if (!report)
        return {
          ...respondToIntent({
            ...input,
            intent: { intent: 'list-reports', reportId: null, careQuery: null },
          }),
          context,
        };
      const status =
        report.status === 'preliminary' ? ' This report is preliminary and may still change.' : '';
      return {
        text: `Here is your ${report.title} report from ${formatDate(report.collectedOn)}, with the reference range the lab prints for each value.${status} ${RESULTS_DISCLAIMER} Would you like to message your doctor or book an appointment?`,
        cards: [{ type: 'report', report }],
        quickReplies: FOLLOW_UP,
        context: { departmentId: report.departmentId },
      };
    }
    case 'find-care': {
      const department =
        matchDepartment(intent.careQuery ?? '', directory) ??
        directory.departments.find((d) => d.id === 'gp');
      /* c8 ignore next */
      if (!department)
        return {
          text: 'Please contact reception for directions.',
          cards: [],
          quickReplies: MAIN_MENU,
          context,
        };
      const doctors = directory.doctors.filter((d) => d.departmentId === department.id);
      return {
        text: `Based on what you described, patients are usually seen in ${department.name} (${department.location}). This helps you find the right place; it is not a medical assessment. If symptoms are sudden or severe, call 112.`,
        cards: [{ type: 'care', department, doctors }],
        quickReplies: [
          { value: 'Book an appointment', label: `Book with ${department.name}` },
          ...MAIN_MENU.slice(0, 2),
        ],
        context: { departmentId: department.id },
      };
    }
    case 'appointments': {
      const upcoming = patient.appointments
        .filter((a) => new Date(a.startsAt).getTime() >= now.getTime())
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .map((a) => ({ ...a, departmentName: departmentName(directory, a.departmentId) }));
      const next = upcoming[0];
      if (!next)
        return {
          text: 'You have no upcoming appointments.',
          cards: [],
          quickReplies: [{ value: 'Book an appointment', label: 'Book an appointment' }],
          context,
        };
      return {
        text: `Your next appointment is on ${formatDate(next.startsAt, true)} with ${next.clinician} (${next.departmentName}), ${next.location}.`,
        cards: [{ type: 'appointments', appointments: upcoming }],
        quickReplies: [
          { value: 'How should I prepare for my visit?', label: 'How to prepare' },
          { value: 'Book an appointment', label: 'Book another' },
        ],
        context: { departmentId: next.departmentId },
      };
    }
    case 'book-appointment': {
      const name = context.departmentId
        ? departmentName(directory, context.departmentId)
        : 'General Medicine';
      return {
        text: `Demo only: a booking request for ${name} has been sent. The team will contact you to confirm a time.`,
        cards: [],
        quickReplies: MAIN_MENU.slice(0, 2),
        context,
      };
    }
    case 'message-doctor': {
      const doctor = context.departmentId
        ? directory.doctors.find((d) => d.departmentId === context.departmentId)
        : undefined;
      const recipient = doctor ? `${doctor.name}'s team` : 'your care team';
      return {
        text: `Demo only: a message request has been sent to ${recipient}. Replies usually arrive within two working days. For anything urgent, call 112.`,
        cards: [],
        quickReplies: MAIN_MENU.slice(0, 2),
        context,
      };
    }
    case 'opening-hours':
      return {
        text: `${directory.name}: outpatient clinics are open ${directory.outpatientHours}. Visiting hours are ${directory.visitingHours}. The emergency department is open 24 hours a day.`,
        cards: [
          {
            type: 'info',
            title: 'Opening hours',
            items: [
              `Outpatient clinics: ${directory.outpatientHours}`,
              `Visiting hours: ${directory.visitingHours}`,
              'Emergency department: 24 hours a day',
              `Switchboard: ${directory.switchboard}`,
            ],
          },
        ],
        quickReplies: MAIN_MENU.slice(0, 3),
        context,
      };
    case 'visit-prep': {
      const next = patient.appointments
        .filter((a) => new Date(a.startsAt).getTime() >= now.getTime())
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
      const items = [...(next?.preparation ?? []), ...directory.generalPreparation];
      return {
        text: next
          ? `To prepare for your visit on ${formatDate(next.startsAt)}:`
          : 'To prepare for a hospital visit:',
        cards: [{ type: 'info', title: 'Visit checklist', items }],
        quickReplies: MAIN_MENU.slice(1, 3),
        context,
      };
    }
    case 'medical-advice':
      return {
        text: `I can't give medical advice or explain what results or symptoms mean. ${RESULTS_DISCLAIMER} I can send a message to your doctor or help you book an appointment. If you feel very unwell, call 112.`,
        cards: [],
        quickReplies: FOLLOW_UP,
        context,
      };
    case 'out-of-scope':
      return {
        text: "I can't help with that. I can show your lab reports and appointments, help you find a department, and share opening hours.",
        cards: [],
        quickReplies: MAIN_MENU,
        context,
      };
  }
}
