import type { EsiLevel } from '@usmansaleem10/triage-core';
import { useUI } from '../context';
import { format } from '../i18n/messages';
import { cx } from './ui';

const TONES: Record<EsiLevel, string> = {
  1: 'rtc:bg-esi-1 rtc:text-esi-1-foreground',
  2: 'rtc:bg-esi-2 rtc:text-esi-2-foreground',
  3: 'rtc:bg-esi-3 rtc:text-esi-3-foreground',
  4: 'rtc:bg-esi-4 rtc:text-esi-4-foreground',
  5: 'rtc:bg-esi-5 rtc:text-esi-5-foreground',
};

export function EsiBadge({ level, size = 'lg' }: { level: EsiLevel; size?: 'sm' | 'lg' }) {
  const { t, classNames } = useUI();
  return (
    <span
      data-testid="esi-badge"
      data-level={level}
      className={cx(
        'rtc:inline-flex rtc:items-center rtc:justify-center rtc:font-semibold rtc:tabular-nums rtc:shadow-sm',
        size === 'lg'
          ? 'rtc:h-16 rtc:min-w-16 rtc:flex-col rtc:rounded-lg rtc:px-3 rtc:leading-none'
          : 'rtc:h-6 rtc:rounded-sm rtc:px-2 rtc:text-xs',
        TONES[level],
        classNames.esiBadge,
      )}
    >
      {size === 'lg' ? (
        <>
          <span className="rtc:text-[0.625rem] rtc:font-semibold rtc:tracking-widest rtc:uppercase rtc:opacity-80">
            ESI
          </span>
          <span className="rtc:mt-1 rtc:text-3xl">{level}</span>
        </>
      ) : (
        format(t.esi.label, { level })
      )}
    </span>
  );
}
