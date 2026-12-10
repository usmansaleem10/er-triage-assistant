import type { PatientCard } from '@usmansaleem10/triage-core';
import { formatDate } from '@usmansaleem10/triage-core';
import { Calendar, Clock, FileText, MapPin, Phone, Stethoscope } from 'lucide-react';
import { useUI } from '../context';
import { format } from '../i18n/messages';
import { Badge, Button, cx } from './ui';

const CARD =
  'rtc:flex rtc:flex-col rtc:gap-2 rtc:rounded-lg rtc:border rtc:border-border rtc:bg-background rtc:p-3';

export function PatientCardView({ card, onAction }: { card: PatientCard; onAction: (text: string) => void }) {
  const { t, classNames } = useUI();
  switch (card.type) {
    case 'report-list':
      return (
        <ul className={cx(CARD, classNames.card)} aria-label={t.patient.reports}>
          {card.reports.map((r) => (
            <li key={r.id} className="rtc:flex rtc:items-center rtc:justify-between rtc:gap-3">
              <span className="rtc:flex rtc:min-w-0 rtc:items-center rtc:gap-2">
                <FileText className="rtc:size-4 rtc:text-muted-foreground" aria-hidden />
                <span className="rtc:flex rtc:flex-col">
                  <span className="rtc:font-medium">{r.title}</span>
                  <span className="rtc:text-xs rtc:text-muted-foreground">
                    {format(t.patient.collected, { date: formatDate(r.collectedOn) })} ·{' '}
                    {t.patient.status[r.status]}
                  </span>
                </span>
              </span>
              <Button
                size="sm"
                variant="outline"
                aria-label={`${t.patient.open}: ${r.title}`}
                onClick={() => {
                  onAction(`Open ${r.title}`);
                }}
              >
                {t.patient.open}
              </Button>
            </li>
          ))}
        </ul>
      );
    case 'report':
      return (
        <div className={cx(CARD, classNames.card)} data-testid="lab-report">
          <div className="rtc:flex rtc:flex-wrap rtc:items-center rtc:gap-2">
            <h3 className="rtc:font-semibold">{card.report.title}</h3>
            <Badge tone={card.report.status === 'final' ? 'neutral' : 'warning'}>
              {t.patient.status[card.report.status]}
            </Badge>
          </div>
          <p className="rtc:text-xs rtc:text-muted-foreground">
            {format(t.patient.collected, { date: formatDate(card.report.collectedOn) })} ·{' '}
            {format(t.patient.orderedBy, { name: card.report.orderedBy })}
          </p>
          <div className="rtc:overflow-x-auto">
            <table className="rtc:w-full rtc:text-start rtc:text-xs">
              <caption className="rtc:sr-only">{card.report.title}</caption>
              <thead>
                <tr className="rtc:border-b rtc:border-border rtc:text-muted-foreground">
                  <th scope="col" className="rtc:py-1.5 rtc:pe-3 rtc:text-start rtc:font-medium">
                    {t.patient.test}
                  </th>
                  <th scope="col" className="rtc:py-1.5 rtc:pe-3 rtc:text-end rtc:font-medium">
                    {t.patient.result}
                  </th>
                  <th scope="col" className="rtc:py-1.5 rtc:text-end rtc:font-medium">
                    {t.patient.reference}
                  </th>
                </tr>
              </thead>
              <tbody>
                {card.report.results.map((r) => (
                  <tr key={r.analyte} className="rtc:border-b rtc:border-border rtc:last:border-0">
                    <th scope="row" className="rtc:py-1.5 rtc:pe-3 rtc:text-start rtc:font-normal">
                      {r.analyte}
                    </th>
                    <td className="rtc:py-1.5 rtc:pe-3 rtc:text-end rtc:tabular-nums">
                      {r.value} <span className="rtc:text-muted-foreground">{r.unit}</span>
                    </td>
                    <td className="rtc:py-1.5 rtc:text-end rtc:text-muted-foreground rtc:tabular-nums">
                      {r.reference} {r.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    case 'care':
      return (
        <div className={cx(CARD, classNames.card)} data-testid="care-card">
          <div className="rtc:flex rtc:items-center rtc:gap-2">
            <Stethoscope className="rtc:size-4 rtc:text-primary" aria-hidden />
            <h3 className="rtc:font-semibold">{card.department.name}</h3>
          </div>
          <p className="rtc:text-xs rtc:text-muted-foreground">{card.department.specialty}</p>
          <ul className="rtc:flex rtc:flex-col rtc:gap-1 rtc:text-xs">
            <li className="rtc:flex rtc:items-center rtc:gap-1.5">
              <MapPin className="rtc:size-3.5" aria-hidden />
              <span className="rtc:sr-only">{t.patient.location}: </span>
              {card.department.location}
            </li>
            <li className="rtc:flex rtc:items-center rtc:gap-1.5">
              <Clock className="rtc:size-3.5" aria-hidden />
              <span className="rtc:sr-only">{t.patient.hours}: </span>
              {card.department.hours}
            </li>
            <li className="rtc:flex rtc:items-center rtc:gap-1.5">
              <Phone className="rtc:size-3.5" aria-hidden />
              <span className="rtc:sr-only">{t.patient.phone}: </span>
              {card.department.phone}
            </li>
          </ul>
          {card.doctors.length > 0 && (
            <div className="rtc:flex rtc:flex-col rtc:gap-1">
              <p className="rtc:text-xs rtc:font-medium">{t.patient.doctors}</p>
              <ul className="rtc:flex rtc:flex-col rtc:gap-0.5 rtc:text-xs">
                {card.doctors.map((d) => (
                  <li key={d.id}>
                    {d.name} <span className="rtc:text-muted-foreground">· {d.focus.join(', ')}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    case 'appointments':
      return (
        <ul className={cx(CARD, classNames.card)} aria-label={t.patient.appointments}>
          {card.appointments.map((a) => (
            <li key={a.id} className="rtc:flex rtc:items-start rtc:gap-2">
              <Calendar className="rtc:mt-0.5 rtc:size-4 rtc:text-muted-foreground" aria-hidden />
              <span className="rtc:flex rtc:flex-col">
                <span className="rtc:font-medium">{formatDate(a.startsAt, true)}</span>
                <span className="rtc:text-xs rtc:text-muted-foreground">
                  {a.kind} · {a.clinician} · {a.departmentName}
                </span>
                <span className="rtc:text-xs rtc:text-muted-foreground">{a.location}</span>
              </span>
            </li>
          ))}
        </ul>
      );
    case 'info':
      return (
        <div className={cx(CARD, classNames.card)}>
          <h3 className="rtc:font-semibold">{card.title}</h3>
          <ul className="rtc:flex rtc:list-disc rtc:flex-col rtc:gap-1 rtc:ps-4 rtc:text-xs">
            {card.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      );
  }
}
