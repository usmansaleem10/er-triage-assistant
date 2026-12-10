import type { ClinicianDecision, EsiLevel, OverrideError, SlotId } from '@usmansaleem10/triage-core';
import { applicableSlots, formatSlotValue, getSlot, vitalStatus } from '@usmansaleem10/triage-core';
import { CircleCheck, CircleDashed, CircleSlash, ClipboardList, Copy } from 'lucide-react';
import { useState } from 'react';
import { useUI } from '../context';
import type { TriageSession } from '../hooks/useTriageSession';
import { format } from '../i18n/messages';
import { EsiBadge } from './EsiBadge';
import { OverrideDialog } from './OverrideDialog';
import { Badge, Button, cx, Section } from './ui';

const VITALS: readonly SlotId[] = [
  'spo2',
  'heartRate',
  'respRate',
  'systolicBp',
  'temperatureC',
  'gcs',
  'painScore',
];

export interface CasePanelProps {
  readonly session: TriageSession;
  readonly onCopy?: (note: string) => void;
}

export function CasePanel({ session, onCopy }: CasePanelProps) {
  const { t, classNames } = useUI();
  const { snapshot } = session;
  const { done, total } = snapshot.plan.progress;
  return (
    <aside
      aria-label={t.casePanel.title}
      className={cx(
        'rtc:flex rtc:flex-col rtc:gap-5 rtc:bg-surface rtc:px-4 rtc:py-4 rtc:text-surface-foreground',
        classNames.casePanel,
      )}
    >
      <div className="rtc:flex rtc:flex-col rtc:gap-2">
        <div className="rtc:flex rtc:items-baseline rtc:justify-between">
          <h2 className="rtc:text-sm rtc:font-semibold">{t.casePanel.title}</h2>
          <span className="rtc:text-xs rtc:text-muted-foreground rtc:tabular-nums">
            {format(t.casePanel.progress, { done, total })}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={t.casePanel.title}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="rtc:h-1 rtc:overflow-hidden rtc:rounded-full rtc:bg-muted"
        >
          <div
            className="rtc:h-full rtc:rounded-full rtc:bg-primary rtc:transition-[width]"
            style={{ width: `${String(total ? (done / total) * 100 : 0)}%` }}
          />
        </div>
      </div>
      <ProposalSection session={session} />
      <VitalsSection session={session} />
      <RulesSection session={session} />
      <ChecklistSection session={session} />
      {session.notes.length > 0 && (
        <Section title={t.casePanel.notes}>
          <ul className="rtc:flex rtc:flex-col rtc:gap-1 rtc:text-xs rtc:text-muted-foreground">
            {session.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Section>
      )}
      <HandoverSection session={session} onCopy={onCopy} />
    </aside>
  );
}

function ProposalSection({ session }: { session: TriageSession }) {
  const { t } = useUI();
  const [overrideOpen, setOverrideOpen] = useState(false);
  const { resolution } = session.snapshot;
  const level = resolution.level;
  return (
    <Section title={t.casePanel.proposal}>
      {level === null ? (
        <p className="rtc:rounded-lg rtc:border rtc:border-dashed rtc:border-border rtc:px-3 rtc:py-3 rtc:text-xs rtc:text-muted-foreground">
          {t.casePanel.pending}
        </p>
      ) : (
        <div
          className="rtc:flex rtc:flex-col rtc:gap-3 rtc:rounded-lg rtc:border rtc:border-border rtc:bg-background rtc:p-3"
          data-testid="esi-proposal"
        >
          <div className="rtc:flex rtc:items-center rtc:gap-3">
            <EsiBadge level={level} />
            <div className="rtc:flex rtc:min-w-0 rtc:flex-col rtc:gap-1">
              <p className="rtc:text-sm rtc:font-semibold">{t.esi.names[level]}</p>
              <Badge
                tone={resolution.modelEffect === 'raised' ? 'warning' : 'neutral'}
                className="rtc:self-start"
              >
                {t.esi.effect[resolution.modelEffect]}
              </Badge>
            </div>
          </div>
          <div className="rtc:flex rtc:flex-col rtc:gap-1.5">
            <p className="rtc:text-xs rtc:font-medium rtc:text-muted-foreground">{t.esi.why}</p>
            <ul className="rtc:flex rtc:flex-col rtc:gap-1.5" data-testid="esi-reasons">
              {resolution.reasons.map((r) => (
                <li key={`${r.source}-${r.text}`} className="rtc:flex rtc:items-start rtc:gap-2 rtc:text-xs">
                  <Badge
                    tone={r.source === 'rule' ? 'danger' : r.source === 'model' ? 'warning' : 'info'}
                    className="rtc:mt-px rtc:shrink-0"
                  >
                    {t.esi.source[r.source]}
                  </Badge>
                  <span dir="auto">{r.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <Decision
            session={session}
            level={level}
            onOverride={() => {
              setOverrideOpen(true);
            }}
          />
          <OverrideDialog
            open={overrideOpen}
            onOpenChange={setOverrideOpen}
            proposedLevel={level}
            ruleLevel={resolution.ruleLevel}
            onSubmit={(l: EsiLevel, reason: string): OverrideError | null => session.override(l, reason)}
          />
        </div>
      )}
    </Section>
  );
}

function decisionText(t: ReturnType<typeof useUI>['t'], d: ClinicianDecision): string {
  return d.kind === 'confirmed'
    ? format(t.decision.confirmed, { level: d.level })
    : format(t.decision.overridden, { from: d.previousLevel, level: d.level });
}

function Decision({
  session,
  level,
  onOverride,
}: {
  session: TriageSession;
  level: EsiLevel;
  onOverride: () => void;
}) {
  const { t } = useUI();
  const { decision } = session;
  return (
    <div className="rtc:flex rtc:flex-col rtc:gap-2">
      {decision && (
        <p
          role="status"
          className="rtc:flex rtc:items-start rtc:gap-1.5 rtc:rounded-md rtc:bg-success-soft rtc:px-2.5 rtc:py-1.5 rtc:text-xs rtc:font-medium rtc:text-success-text"
        >
          <CircleCheck className="rtc:mt-px rtc:size-3.5" aria-hidden />
          <span>
            {decisionText(t, decision)}
            {decision.kind === 'overridden' && (
              <span className="rtc:block rtc:font-normal">{decision.reason}</span>
            )}
          </span>
        </p>
      )}
      {session.decisionStale && (
        <p className="rtc:rounded-md rtc:bg-warning-soft rtc:px-2.5 rtc:py-1.5 rtc:text-xs rtc:text-warning-text">
          {t.decision.stale}
        </p>
      )}
      <div className="rtc:flex rtc:flex-wrap rtc:gap-2">
        <Button variant="primary" size="sm" onClick={session.confirm} disabled={session.busy}>
          {format(t.decision.confirm, { level })}
        </Button>
        <Button variant="outline" size="sm" onClick={onOverride} disabled={session.busy}>
          {t.decision.override}
        </Button>
      </div>
    </div>
  );
}

function VitalsSection({ session }: { session: TriageSession }) {
  const { t } = useUI();
  const c = session.case;
  const shown = VITALS.filter((id) => id !== 'gcs' || applicableSlots(c).some((s) => s.id === 'gcs'));
  return (
    <Section title={t.casePanel.vitals}>
      <dl className="rtc:grid rtc:grid-cols-2 rtc:gap-1.5 rtc:@sm:grid-cols-3">
        {shown.map((id) => {
          const slot = getSlot(id);
          const status = vitalStatus(c, id);
          const value =
            formatSlotValue(c, id) ?? (c.unavailable.includes(id) ? t.casePanel.unavailable : '—');
          return (
            <div
              key={id}
              data-testid={`vital-${id}`}
              data-status={status}
              className={cx(
                'rtc:flex rtc:flex-col rtc:gap-0.5 rtc:rounded-md rtc:border rtc:px-2.5 rtc:py-1.5',
                status === 'critical' && 'rtc:border-danger rtc:bg-danger-soft',
                status === 'warning' && 'rtc:border-warning rtc:bg-warning-soft',
                (status === 'normal' || status === 'missing') && 'rtc:border-border rtc:bg-background',
              )}
            >
              <dt className="rtc:text-[0.6875rem] rtc:text-muted-foreground">{slot.label}</dt>
              <dd
                className={cx(
                  'rtc:text-sm rtc:font-semibold rtc:tabular-nums',
                  status === 'critical' && 'rtc:text-danger-text',
                  status === 'warning' && 'rtc:text-warning-text',
                  status === 'missing' && 'rtc:font-normal rtc:text-muted-foreground',
                )}
              >
                {value}
                {(status === 'critical' || status === 'warning') && (
                  <span className="rtc:sr-only"> ({t.casePanel.vitalStatus[status]})</span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </Section>
  );
}

function RulesSection({ session }: { session: TriageSession }) {
  const { t } = useUI();
  const { fired } = session.snapshot;
  const forcing = fired.filter((r) => r.level !== null);
  const advisories = fired.filter((r) => r.level === null);
  return (
    <Section title={t.casePanel.rules} aside={fired.length > 0 ? <Badge>{fired.length}</Badge> : undefined}>
      {fired.length === 0 ? (
        <p className="rtc:text-xs rtc:text-muted-foreground">{t.casePanel.noRules}</p>
      ) : (
        <ul className="rtc:flex rtc:flex-col rtc:gap-1.5" data-testid="fired-rules">
          {[...forcing, ...advisories].map((r) => (
            <li
              key={r.id}
              data-rule-id={r.id}
              className={cx(
                'rtc:flex rtc:flex-col rtc:gap-0.5 rtc:rounded-md rtc:border-s-2 rtc:px-2.5 rtc:py-1.5 rtc:text-xs',
                r.level !== null
                  ? 'rtc:border-danger rtc:bg-danger-soft'
                  : 'rtc:border-warning rtc:bg-warning-soft',
              )}
            >
              <span className="rtc:flex rtc:items-center rtc:gap-1.5">
                <code className="rtc:font-mono rtc:text-[0.6875rem] rtc:text-muted-foreground">{r.id}</code>
                {r.level !== null ? (
                  <Badge tone="danger">{format(t.esi.label, { level: r.level })}</Badge>
                ) : (
                  <Badge tone="warning">{t.casePanel.advisory}</Badge>
                )}
              </span>
              <span dir="auto">{r.reason}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function ChecklistSection({ session }: { session: TriageSession }) {
  const { t } = useUI();
  const c = session.case;
  const slots = applicableSlots(c).filter((s) => !VITALS.includes(s.id));
  return (
    <Section title={t.casePanel.checklist}>
      <ul className="rtc:flex rtc:flex-col rtc:gap-1">
        {slots.map((s) => {
          const value = formatSlotValue(c, s.id);
          const unavailable = c.unavailable.includes(s.id);
          return (
            <li
              key={s.id}
              className="rtc:flex rtc:items-start rtc:gap-2 rtc:text-xs"
              data-testid={`slot-${s.id}`}
              data-filled={value !== undefined}
            >
              {value !== undefined ? (
                <CircleCheck className="rtc:mt-px rtc:size-3.5 rtc:text-success" aria-hidden />
              ) : unavailable ? (
                <CircleSlash className="rtc:mt-px rtc:size-3.5 rtc:text-muted-foreground" aria-hidden />
              ) : (
                <CircleDashed className="rtc:mt-px rtc:size-3.5 rtc:text-muted-foreground" aria-hidden />
              )}
              <span className="rtc:w-32 rtc:shrink-0 rtc:text-muted-foreground">{s.label}</span>
              <span
                className={cx(
                  'rtc:min-w-0 rtc:break-words',
                  value === undefined && 'rtc:text-muted-foreground',
                )}
              >
                {value ?? (unavailable ? t.casePanel.unavailable : t.casePanel.missing)}
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function HandoverSection({
  session,
  onCopy,
}: {
  session: TriageSession;
  onCopy: ((note: string) => void) | undefined;
}) {
  const { t } = useUI();
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [fallback, setFallback] = useState<string | null>(null);
  const copy = async () => {
    const note = session.handoverNote();
    try {
      await navigator.clipboard.writeText(note);
      setStatus('copied');
      setFallback(null);
      onCopy?.(note);
    } catch {
      setStatus('failed');
      setFallback(note);
    }
  };
  return (
    <div className="rtc:flex rtc:flex-col rtc:gap-2 rtc:border-t rtc:border-border rtc:pt-4">
      <Button
        variant="outline"
        onClick={() => void copy()}
        disabled={session.snapshot.case.chiefComplaint === undefined}
      >
        <Copy className="rtc:size-4" aria-hidden />
        {t.handover.copy}
      </Button>
      <p role="status" className="rtc:min-h-4 rtc:text-xs rtc:text-muted-foreground">
        {status === 'copied' ? t.handover.copied : status === 'failed' ? t.handover.failed : ''}
      </p>
      {fallback && (
        <label className="rtc:flex rtc:flex-col rtc:gap-1 rtc:text-xs">
          <span className="rtc:flex rtc:items-center rtc:gap-1 rtc:font-medium">
            <ClipboardList className="rtc:size-3.5" aria-hidden />
            {t.handover.copy}
          </span>
          <textarea
            readOnly
            value={fallback}
            rows={8}
            className="rtc:rounded-md rtc:border rtc:border-input rtc:bg-background rtc:p-2 rtc:font-mono rtc:text-[0.6875rem]"
          />
        </label>
      )}
    </div>
  );
}
