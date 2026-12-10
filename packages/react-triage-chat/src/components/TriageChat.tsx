import type {
  ClinicianDecision,
  ModeDefinition,
  PatientTurnResult,
  TriageTurnResult,
} from '@usmansaleem10/triage-core';
import { DEFAULT_MODES } from '@usmansaleem10/triage-core';
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import type { CSSProperties, ReactNode } from 'react';
import { useMemo, useRef, useState } from 'react';
import type { TriageClient } from '../client/client';
import { createTriageClient } from '../client/client';
import { UIContext } from '../context';
import { useServerInfo } from '../hooks/useServerInfo';
import type { PartialMessages } from '../i18n/messages';
import { mergeMessages } from '../i18n/messages';
import type { SpeechInputAdapter, SpeechOutputAdapter } from '../speech/types';
import { createWebSpeechInput, createWebSpeechOutput } from '../speech/webSpeech';
import type { TriageClassNames } from '../theme/classNames';
import type { TriageTheme } from '../theme/theme';
import { themeToStyle } from '../theme/theme';
import { useResolvedColorScheme } from '../theme/useColorScheme';
import { ModeSwitcher, ProviderBadge, SafetyBanner } from './Chrome';
import { PatientWorkspace } from './PatientWorkspace';
import { NewCaseButton, TriageWorkspace } from './TriageWorkspace';
import { cx } from './ui';

export interface TriageChatProps {
  /** Base URL of the mounted triage-server handler. Ignored when `client` is given. Defaults to "/api". */
  readonly endpoint?: string;
  readonly client?: TriageClient;
  /** Modes offered in the switcher, in order. Defaults to the three built-in modes. */
  readonly modes?: readonly ModeDefinition[];
  readonly defaultMode?: string;
  /** Controlled mode id. */
  readonly mode?: string;
  readonly onModeChange?: (mode: string) => void;
  readonly theme?: TriageTheme;
  readonly messages?: PartialMessages;
  readonly dir?: 'ltr' | 'rtl';
  /** BCP 47 language for speech recognition and synthesis. */
  readonly lang?: string;
  readonly classNames?: TriageClassNames;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly speechInput?: SpeechInputAdapter;
  readonly speechOutput?: SpeechOutputAdapter;
  readonly showHeader?: boolean;
  readonly showModeSwitcher?: boolean;
  /** Extra content at the end of the header (for example a theme switcher). */
  readonly headerActions?: ReactNode;
  readonly title?: string;
  readonly onTriageResult?: (result: TriageTurnResult) => void;
  readonly onPatientResult?: (result: PatientTurnResult) => void;
  readonly onDecision?: (decision: ClinicianDecision) => void;
  readonly onHandoverCopied?: (note: string) => void;
}

const noop = (): void => undefined;

/**
 * The complete assistant: mode switcher, safety banner, chat and the mode's side panel.
 * Each mode keeps its own conversation while you switch between them.
 */
export function TriageChat(props: TriageChatProps) {
  const modes = props.modes ?? DEFAULT_MODES;
  const client = useMemo(
    () => props.client ?? createTriageClient({ endpoint: props.endpoint ?? '/api' }),
    [props.client, props.endpoint],
  );
  const info = useServerInfo(client);
  const [uncontrolledMode, setUncontrolledMode] = useState(props.defaultMode ?? modes[0]?.id ?? 'triage');
  const modeId = props.mode ?? uncontrolledMode;
  const mode = modes.find((m) => m.id === modeId) ?? modes[0];
  const [visited, setVisited] = useState<readonly string[]>([modeId]);
  if (!visited.includes(modeId)) setVisited([...visited, modeId]);

  const scheme = useResolvedColorScheme(props.theme?.colorScheme ?? 'light');
  const t = useMemo(() => mergeMessages(props.messages), [props.messages]);
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const dir = props.dir ?? 'ltr';
  const ui = useMemo(
    () => ({ t, classNames: props.classNames ?? {}, portalContainer: portal, dir }),
    [t, props.classNames, portal, dir],
  );
  const speechInput = useMemo(() => props.speechInput ?? createWebSpeechInput(), [props.speechInput]);
  const speechOutput = useMemo(() => props.speechOutput ?? createWebSpeechOutput(), [props.speechOutput]);
  const resets = useRef(new Map<string, () => void>());
  const registers = useMemo(
    () =>
      new Map(
        modes.map((m) => [
          m.id,
          (reset: () => void) => {
            resets.current.set(m.id, reset);
          },
        ]),
      ),
    [modes],
  );

  const style: CSSProperties = {
    ...themeToStyle(props.theme?.tokens),
    ...(scheme === 'dark' ? themeToStyle(props.theme?.darkTokens) : {}),
    ...props.style,
  };

  const changeMode = (id: string) => {
    setUncontrolledMode(id);
    props.onModeChange?.(id);
  };

  if (!mode) return null;
  const lang = props.lang ?? 'en-GB';

  return (
    <div
      dir={dir}
      lang={lang}
      data-rtc-scheme={scheme}
      data-rtc-density={props.theme?.density ?? 'comfortable'}
      data-mode={mode.id}
      style={style}
      className={cx(
        'rtc-root rtc:@container rtc:flex rtc:h-full rtc:min-h-0 rtc:flex-col rtc:overflow-hidden',
        props.className,
        props.classNames?.root,
      )}
    >
      <UIContext.Provider value={ui}>
        <TooltipPrimitive.Provider delayDuration={300}>
          {props.showHeader !== false && (
            <header
              className={cx(
                'rtc:flex rtc:flex-wrap rtc:items-center rtc:gap-x-3 rtc:gap-y-2 rtc:border-b rtc:border-border rtc:px-4 rtc:py-2.5',
                props.classNames?.header,
              )}
            >
              <h2 className="rtc:text-sm rtc:font-semibold">{props.title ?? t.title}</h2>
              <ProviderBadge info={info} />
              <div className="rtc:ms-auto rtc:flex rtc:flex-wrap rtc:items-center rtc:gap-2">
                {props.showModeSwitcher !== false && modes.length > 1 && (
                  <ModeSwitcher modes={modes} value={mode.id} onChange={changeMode} />
                )}
                <NewCaseButton onClick={() => resets.current.get(mode.id)?.()} />
                {props.headerActions}
              </div>
            </header>
          )}
          <SafetyBanner mode={mode} />
          {modes
            .filter((m) => visited.includes(m.id))
            .map((m) => (
              <div
                key={m.id}
                hidden={m.id !== mode.id}
                className={cx(
                  'rtc:min-h-0 rtc:flex-1 rtc:flex-col rtc:overflow-y-auto rtc:@4xl:overflow-hidden',
                  m.id === mode.id && 'rtc:flex',
                )}
              >
                {m.engine === 'patient' ? (
                  <PatientWorkspace
                    client={client}
                    mode={m}
                    registerReset={registers.get(m.id) ?? noop}
                    {...(props.onPatientResult ? { onResult: props.onPatientResult } : {})}
                  />
                ) : (
                  <TriageWorkspace
                    client={client}
                    mode={m}
                    speechInput={speechInput}
                    speechOutput={speechOutput}
                    lang={lang}
                    registerReset={registers.get(m.id) ?? noop}
                    {...(props.onTriageResult ? { onResult: props.onTriageResult } : {})}
                    {...(props.onDecision ? { onDecision: props.onDecision } : {})}
                    {...(props.onHandoverCopied ? { onHandoverCopied: props.onHandoverCopied } : {})}
                  />
                )}
              </div>
            ))}
          <div ref={setPortal} />
        </TooltipPrimitive.Provider>
      </UIContext.Provider>
    </div>
  );
}
