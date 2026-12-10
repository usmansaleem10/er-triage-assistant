import type { ModeDefinition, PatientTurnResult } from '@usmansaleem10/triage-core';
import { formatDate } from '@usmansaleem10/triage-core';
import { LogOut, Phone, ShieldAlert, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TriageClient } from '../client/client';
import { useUI } from '../context';
import { PATIENT_START_REPLIES, usePatientSession } from '../hooks/usePatientSession';
import { format } from '../i18n/messages';
import { ChatPanel } from './ChatPanel';
import { PatientCardView } from './PatientCards';
import { Button, Section } from './ui';

export interface PatientWorkspaceProps {
  readonly client: TriageClient;
  readonly mode: ModeDefinition;
  readonly onResult?: (result: PatientTurnResult) => void;
  readonly registerReset?: (reset: () => void) => void;
}

const EMERGENCY_NUMBERS = /(112|0800 111 0 111)/;

export function PatientWorkspace({ client, mode, onResult, registerReset }: PatientWorkspaceProps) {
  const { t } = useUI();
  const session = usePatientSession({ client, mode, ...(onResult ? { onResult } : {}) });
  const [draft, setDraft] = useState('');
  const [mountedAt] = useState(() => Date.now());
  const { reset } = session;
  useEffect(() => {
    registerReset?.(() => {
      reset();
      setDraft('');
    });
  }, [registerReset, reset]);

  if (!session.patient) {
    return (
      <div className="rtc:flex rtc:flex-1 rtc:items-center rtc:justify-center rtc:p-6">
        <div className="rtc:flex rtc:w-full rtc:max-w-sm rtc:flex-col rtc:gap-4 rtc:rounded-xl rtc:border rtc:border-border rtc:bg-surface rtc:p-6 rtc:shadow-sm">
          <div className="rtc:flex rtc:items-center rtc:gap-2">
            <UserRound className="rtc:size-5 rtc:text-primary" aria-hidden />
            <h2 className="rtc:text-base rtc:font-semibold">{t.patient.signInTitle}</h2>
          </div>
          <p className="rtc:text-sm rtc:text-muted-foreground">{t.patient.signInDescription}</p>
          <Button variant="primary" onClick={() => void session.signIn()} disabled={session.busy}>
            {t.patient.signInButton}
          </Button>
          {session.error && (
            <p role="alert" className="rtc:text-xs rtc:text-danger-text">
              {format(t.error, { message: session.error })}
            </p>
          )}
          <p className="rtc:text-xs rtc:text-muted-foreground">{t.patient.authNote}</p>
        </div>
      </div>
    );
  }

  const last = [...session.messages].reverse().find((m) => m.role === 'assistant' && !m.streaming);
  const patient = session.patient;
  const upcoming = patient.appointments.filter((a) => new Date(a.startsAt).getTime() >= mountedAt);

  return (
    <div className="rtc:flex rtc:min-h-0 rtc:flex-1 rtc:flex-col rtc:@4xl:flex-row">
      <section
        aria-label={mode.label}
        className="rtc:flex rtc:min-h-[28rem] rtc:min-w-0 rtc:flex-1 rtc:flex-col rtc:@4xl:min-h-0"
      >
        <ChatPanel
          messages={session.messages}
          busy={session.busy}
          onSend={(text) => void session.send(text)}
          quickReplies={session.escalated ? [] : (last?.quickReplies ?? PATIENT_START_REPLIES)}
          placeholder={t.patientComposerPlaceholder}
          value={draft}
          onValueChange={setDraft}
          renderCards={(m) =>
            m.tone === 'emergency' ? (
              <EmergencyActions text={m.text} />
            ) : (
              m.cards?.map((card, i) => (
                <PatientCardView
                  key={`${m.id}-${String(i)}`}
                  card={card}
                  onAction={(text) => void session.send(text)}
                />
              ))
            )
          }
          lockedNotice={
            session.escalated ? (
              <div
                className="rtc:flex rtc:flex-wrap rtc:items-center rtc:justify-between rtc:gap-2"
                data-testid="patient-locked"
              >
                <p className="rtc:flex rtc:items-center rtc:gap-2 rtc:text-sm">
                  <ShieldAlert className="rtc:size-4 rtc:text-danger" aria-hidden />
                  {t.patient.emergencyStopped}
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    session.reset();
                  }}
                >
                  {t.patient.startOver}
                </Button>
              </div>
            ) : undefined
          }
        />
      </section>
      <aside
        aria-label={t.patient.quickActions}
        className="rtc:flex rtc:flex-col rtc:gap-5 rtc:border-t rtc:border-border rtc:bg-surface rtc:p-4 rtc:@4xl:w-[20rem] rtc:@4xl:shrink-0 rtc:@4xl:overflow-y-auto rtc:@4xl:border-s rtc:@4xl:border-t-0"
      >
        <div className="rtc:flex rtc:items-center rtc:justify-between rtc:gap-2">
          <p className="rtc:flex rtc:items-center rtc:gap-2 rtc:text-sm rtc:font-medium">
            <UserRound className="rtc:size-4 rtc:text-muted-foreground" aria-hidden />
            {format(t.patient.signedInAs, { name: patient.displayName })}
          </p>
          <Button size="sm" variant="ghost" onClick={session.signOut}>
            <LogOut className="rtc:size-3.5" aria-hidden />
            {t.patient.signOut}
          </Button>
        </div>
        <Section title={t.patient.reports}>
          <ul className="rtc:flex rtc:flex-col rtc:gap-1">
            {patient.reports.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  disabled={session.busy || session.escalated}
                  onClick={() => void session.send(`Open ${r.title}`)}
                  className="rtc:flex rtc:w-full rtc:items-center rtc:justify-between rtc:gap-2 rtc:rounded-md rtc:px-2 rtc:py-1.5 rtc:text-start rtc:text-xs rtc:hover:bg-muted rtc:disabled:opacity-50"
                >
                  <span className="rtc:font-medium">{r.title}</span>
                  <span className="rtc:text-muted-foreground">{formatDate(r.collectedOn)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
        <Section title={t.patient.appointments}>
          <ul className="rtc:flex rtc:flex-col rtc:gap-2 rtc:text-xs">
            {upcoming.map((a) => (
              <li key={a.id} className="rtc:flex rtc:flex-col">
                <span className="rtc:font-medium">{formatDate(a.startsAt, true)}</span>
                <span className="rtc:text-muted-foreground">{a.clinician}</span>
              </li>
            ))}
          </ul>
        </Section>
        <p className="rtc:text-xs rtc:text-muted-foreground">{t.patient.authNote}</p>
      </aside>
    </div>
  );
}

function EmergencyActions({ text }: { text: string }) {
  const numbers = text.match(new RegExp(EMERGENCY_NUMBERS.source, 'g')) ?? ['112'];
  return (
    <div className="rtc:flex rtc:flex-wrap rtc:gap-2" data-testid="emergency-actions">
      {[...new Set(numbers)].map((n) => (
        <a
          key={n}
          href={`tel:${n.replace(/\s/g, '')}`}
          className="rtc:inline-flex rtc:h-10 rtc:items-center rtc:gap-2 rtc:rounded-md rtc:bg-danger rtc:px-4 rtc:text-sm rtc:font-semibold rtc:text-danger-foreground rtc:shadow-sm"
        >
          <Phone className="rtc:size-4" aria-hidden />
          {n}
        </a>
      ))}
    </div>
  );
}
