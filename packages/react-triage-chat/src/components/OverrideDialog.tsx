import type { EsiLevel, OverrideError } from '@usmansaleem10/triage-core';
import { ESI_LEVELS, OVERRIDE_REASON_MIN } from '@usmansaleem10/triage-core';
import { Dialog, RadioGroup } from 'radix-ui';
import { useId, useState } from 'react';
import { useUI } from '../context';
import { format } from '../i18n/messages';
import { Button, cx } from './ui';

export interface OverrideDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly proposedLevel: EsiLevel;
  /** Deterministic rule level; overriding to a less urgent level shows a warning. */
  readonly ruleLevel: EsiLevel | null;
  readonly onSubmit: (level: EsiLevel, reason: string) => OverrideError | null;
}

export function OverrideDialog({
  open,
  onOpenChange,
  proposedLevel,
  ruleLevel,
  onSubmit,
}: OverrideDialogProps) {
  const { t, portalContainer } = useUI();
  const [level, setLevel] = useState<EsiLevel>(proposedLevel);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<OverrideError | null>(null);
  const reasonId = useId();
  const errorId = useId();
  const lessUrgent = ruleLevel !== null && level > ruleLevel;

  const reset = () => {
    setLevel(proposedLevel);
    setReason('');
    setError(null);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <Dialog.Portal container={portalContainer}>
        <Dialog.Overlay className="rtc:fixed rtc:inset-0 rtc:z-40 rtc:bg-overlay" />
        <Dialog.Content className="rtc:fixed rtc:start-1/2 rtc:top-1/2 rtc:z-50 rtc:flex rtc:w-[min(28rem,calc(100vw-2rem))] rtc:-translate-x-1/2 rtc:-translate-y-1/2 rtc:flex-col rtc:gap-4 rtc:rounded-xl rtc:border rtc:border-border rtc:bg-background rtc:p-5 rtc:shadow-lg rtc:motion-safe:animate-rtc-in rtc:rtl:translate-x-1/2">
          <div className="rtc:flex rtc:flex-col rtc:gap-1">
            <Dialog.Title className="rtc:text-base rtc:font-semibold">{t.overrideDialog.title}</Dialog.Title>
            <Dialog.Description className="rtc:text-sm rtc:text-muted-foreground">
              {t.overrideDialog.description}
            </Dialog.Description>
          </div>
          <form
            className="rtc:flex rtc:flex-col rtc:gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const result = onSubmit(level, reason);
              setError(result);
              if (!result) {
                reset();
                onOpenChange(false);
              }
            }}
          >
            <fieldset className="rtc:flex rtc:flex-col rtc:gap-2">
              <legend className="rtc:mb-2 rtc:text-sm rtc:font-medium">{t.overrideDialog.level}</legend>
              <RadioGroup.Root
                value={String(level)}
                onValueChange={(v) => {
                  setLevel(Number(v) as EsiLevel);
                }}
                aria-label={t.overrideDialog.level}
                className="rtc:grid rtc:grid-cols-5 rtc:gap-1.5"
              >
                {ESI_LEVELS.map((l) => (
                  <RadioGroup.Item
                    key={l}
                    value={String(l)}
                    aria-label={`${format(t.esi.label, { level: l })}: ${t.esi.names[l]}`}
                    className={cx(
                      'rtc:flex rtc:h-11 rtc:items-center rtc:justify-center rtc:rounded-md rtc:border rtc:text-sm rtc:font-semibold rtc:tabular-nums',
                      'rtc:border-border rtc:bg-background rtc:hover:bg-muted',
                      'rtc:data-[state=checked]:border-primary rtc:data-[state=checked]:bg-primary rtc:data-[state=checked]:text-primary-foreground',
                    )}
                  >
                    {l}
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
              <p className="rtc:text-xs rtc:text-muted-foreground">{t.esi.names[level]}</p>
            </fieldset>
            {lessUrgent && (
              <p className="rtc:rounded-md rtc:bg-warning-soft rtc:px-3 rtc:py-2 rtc:text-xs rtc:text-warning-text">
                {format(t.overrideDialog.lessUrgent, { level: ruleLevel })}
              </p>
            )}
            <div className="rtc:flex rtc:flex-col rtc:gap-1.5">
              <label htmlFor={reasonId} className="rtc:text-sm rtc:font-medium">
                {t.overrideDialog.reason}
              </label>
              <textarea
                id={reasonId}
                rows={3}
                required
                value={reason}
                aria-invalid={error === 'reason-required' || error === 'reason-too-short'}
                aria-describedby={error ? errorId : undefined}
                placeholder={t.overrideDialog.reasonPlaceholder}
                onChange={(e) => {
                  setReason(e.target.value);
                }}
                className="rtc:rounded-md rtc:border rtc:border-input rtc:bg-background rtc:px-3 rtc:py-2 rtc:aria-invalid:border-danger"
              />
              {error && (
                <p id={errorId} role="alert" className="rtc:text-xs rtc:font-medium rtc:text-danger-text">
                  {format(t.overrideDialog.errors[error], { min: OVERRIDE_REASON_MIN })}
                </p>
              )}
            </div>
            <div className="rtc:flex rtc:justify-end rtc:gap-2">
              <Dialog.Close asChild>
                <Button variant="ghost">{t.overrideDialog.cancel}</Button>
              </Dialog.Close>
              <Button type="submit" variant="primary">
                {t.overrideDialog.submit}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
