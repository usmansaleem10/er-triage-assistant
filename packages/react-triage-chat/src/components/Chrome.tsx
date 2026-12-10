import type { EsiResolution, ModeDefinition, ServerInfo } from '@usmansaleem10/triage-core';
import { Info, Siren, TriangleAlert } from 'lucide-react';
import { ToggleGroup } from 'radix-ui';
import { useUI } from '../context';
import { format } from '../i18n/messages';
import { Badge, cx, Tooltip } from './ui';

export function SafetyBanner({ mode }: { mode: ModeDefinition }) {
  const { classNames } = useUI();
  const Icon = mode.banner.tone === 'warning' ? TriangleAlert : Info;
  return (
    <p
      data-testid="safety-banner"
      className={cx(
        'rtc:flex rtc:items-center rtc:gap-2 rtc:border-b rtc:px-4 rtc:py-2 rtc:text-xs rtc:font-medium',
        mode.banner.tone === 'warning'
          ? 'rtc:border-warning rtc:bg-warning-soft rtc:text-warning-text'
          : 'rtc:border-border rtc:bg-info-soft rtc:text-info-text',
        classNames.banner,
      )}
    >
      <Icon className="rtc:size-4" aria-hidden />
      <span dir="auto">{mode.banner.text}</span>
    </p>
  );
}

export function ImmediateAlert({ resolution }: { resolution: EsiResolution }) {
  const { t, classNames } = useUI();
  if (!resolution.immediate || resolution.level === null) return null;
  const first = resolution.reasons[0];
  return (
    <div
      role="alert"
      data-testid="immediate-alert"
      className={cx(
        'rtc:mx-4 rtc:mt-3 rtc:flex rtc:items-start rtc:gap-3 rtc:rounded-lg rtc:border-2 rtc:border-danger rtc:bg-danger-soft rtc:px-3 rtc:py-2.5 rtc:text-danger-text rtc:motion-safe:animate-rtc-pulse',
        classNames.alert,
      )}
    >
      <Siren className="rtc:mt-0.5 rtc:size-5" aria-hidden />
      <div className="rtc:flex rtc:flex-col rtc:gap-0.5">
        <p className="rtc:text-sm rtc:font-bold rtc:tracking-wide rtc:uppercase">{t.alert.title}</p>
        <p className="rtc:text-sm rtc:text-foreground">
          {format(t.alert.body, { level: resolution.level })}
          {first && (
            <span dir="auto" className="rtc:block rtc:text-xs rtc:text-muted-foreground">
              {first.text}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

export function ModeSwitcher({
  modes,
  value,
  onChange,
}: {
  modes: readonly ModeDefinition[];
  value: string;
  onChange: (id: string) => void;
}) {
  const { t, classNames, dir } = useUI();
  return (
    <ToggleGroup.Root
      type="single"
      dir={dir}
      value={value}
      onValueChange={(v) => {
        if (v) onChange(v);
      }}
      aria-label={t.modeSwitcherLabel}
      className={cx(
        'rtc:inline-flex rtc:rounded-lg rtc:border rtc:border-border rtc:bg-muted rtc:p-0.5',
        classNames.modeSwitcher,
      )}
    >
      {modes.map((m) => (
        <ToggleGroup.Item
          key={m.id}
          value={m.id}
          title={m.description}
          className="rtc:inline-flex rtc:h-8 rtc:items-center rtc:gap-1.5 rtc:rounded-md rtc:px-3 rtc:text-xs rtc:font-medium rtc:text-muted-foreground rtc:transition-colors rtc:hover:text-foreground rtc:data-[state=on]:bg-background rtc:data-[state=on]:text-foreground rtc:data-[state=on]:shadow-sm"
        >
          {m.label}
          <span className="rtc:sr-only">
            ({m.audience === 'staff' ? t.audience.staff : t.audience.public})
          </span>
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

export function ProviderBadge({ info }: { info: ServerInfo | null }) {
  const { t } = useUI();
  if (!info) return <Badge>{t.provider.unknown}</Badge>;
  const mock = info.provider.kind === 'mock';
  return (
    <Tooltip
      label={
        mock
          ? t.provider.mockTooltip
          : format(t.provider.remoteTooltip, { model: info.model ?? info.provider.label })
      }
    >
      <span
        tabIndex={0}
        data-testid="provider-badge"
        data-kind={info.provider.kind}
        className="rtc:inline-flex rtc:rounded-sm"
      >
        <Badge tone={mock ? 'info' : 'success'}>
          <span
            aria-hidden
            className={cx('rtc:size-1.5 rtc:rounded-full', mock ? 'rtc:bg-primary' : 'rtc:bg-success')}
          />
          {mock ? t.provider.mock : t.provider.remote}
        </Badge>
      </span>
    </Tooltip>
  );
}
