import type { ClinicianDecision, ModeDefinition, TriageTurnResult } from '@usmansaleem10/triage-core';
import { getSlot } from '@usmansaleem10/triage-core';
import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { TriageClient } from '../client/client';
import { useUI } from '../context';
import { useTriageSession } from '../hooks/useTriageSession';
import type { SpeechInputAdapter, SpeechOutputAdapter } from '../speech/types';
import { usePrefersReducedMotion } from '../theme/useColorScheme';
import { CasePanel } from './CasePanel';
import { ChatPanel } from './ChatPanel';
import { ImmediateAlert } from './Chrome';
import { VoiceControls } from './VoiceControls';
import { IconButton } from './ui';

export interface TriageWorkspaceProps {
  readonly client: TriageClient;
  readonly mode: ModeDefinition;
  readonly speechInput: SpeechInputAdapter;
  readonly speechOutput: SpeechOutputAdapter;
  readonly lang: string;
  readonly onResult?: (result: TriageTurnResult) => void;
  readonly onDecision?: (decision: ClinicianDecision) => void;
  readonly onHandoverCopied?: (note: string) => void;
  /** Lets the header render a "New case" button wired to this workspace. */
  readonly registerReset?: (reset: () => void) => void;
}

export function TriageWorkspace(props: TriageWorkspaceProps) {
  const { t } = useUI();
  const session = useTriageSession({
    client: props.client,
    mode: props.mode,
    ...(props.onResult ? { onResult: props.onResult } : {}),
    ...(props.onDecision ? { onDecision: props.onDecision } : {}),
  });
  const [draft, setDraft] = useState('');
  const reducedMotion = usePrefersReducedMotion();
  const [speak, setSpeak] = useState(() => !reducedMotion);
  const spokenRef = useRef<string | null>(null);
  const voice = props.mode.input.voice;
  const slots = props.mode.slotPlan ?? [];
  const pending = session.pendingSlot ? getSlot(session.pendingSlot, slots) : null;
  const numericSlot = !voice && pending?.kind === 'number' && pending.id !== 'ageYears' ? pending : null;

  const { registerReset } = props;
  const { reset } = session;
  useEffect(() => {
    registerReset?.(() => {
      reset();
      setDraft('');
    });
  }, [registerReset, reset]);

  // Speak each completed assistant reply in voice mode.
  const last = session.messages.at(-1);
  const { speechOutput } = props;
  useEffect(() => {
    if (!voice || !speak || !speechOutput.supported || last?.role !== 'assistant' || last.streaming) return;
    if (spokenRef.current === last.id) return;
    spokenRef.current = last.id;
    speechOutput.speak(last.text, { lang: props.lang });
  }, [voice, speak, last, speechOutput, props.lang]);

  useEffect(
    () => () => {
      speechOutput.cancel();
    },
    [speechOutput],
  );

  return (
    <div className="rtc:flex rtc:min-h-0 rtc:flex-1 rtc:flex-col rtc:@4xl:flex-row">
      <section
        aria-label={props.mode.label}
        className="rtc:flex rtc:min-h-[28rem] rtc:min-w-0 rtc:flex-1 rtc:flex-col rtc:@4xl:min-h-0"
      >
        <ImmediateAlert resolution={session.snapshot.resolution} />
        <ChatPanel
          messages={session.messages}
          busy={session.busy}
          onSend={(text) => void session.send(text)}
          onEdit={(id, text) => void session.editAnswer(id, text)}
          quickReplies={pending?.quickReplies ?? []}
          placeholder={pending?.hint ?? t.composerPlaceholder}
          numericSlot={numericSlot}
          value={draft}
          onValueChange={setDraft}
          composerAddon={
            voice ? (
              <VoiceControls
                input={props.speechInput}
                outputSupported={props.speechOutput.supported}
                speak={speak}
                onSpeakChange={(next) => {
                  setSpeak(next);
                  if (!next) props.speechOutput.cancel();
                }}
                onTranscript={setDraft}
                lang={props.lang}
                disabled={session.busy}
              />
            ) : undefined
          }
        />
      </section>
      <div className="rtc:border-t rtc:border-border rtc:@4xl:w-[22rem] rtc:@4xl:shrink-0 rtc:@4xl:overflow-y-auto rtc:@4xl:border-s rtc:@4xl:border-t-0 rtc:@6xl:w-[26rem]">
        <CasePanel
          session={session}
          {...(props.onHandoverCopied ? { onCopy: props.onHandoverCopied } : {})}
        />
      </div>
    </div>
  );
}

export function NewCaseButton({ onClick }: { onClick: () => void }) {
  const { t } = useUI();
  return (
    <IconButton
      label={t.newCase}
      tooltip={t.newCaseTooltip}
      onClick={onClick}
      variant="outline"
      data-testid="new-case"
    >
      <RotateCcw className="rtc:size-4" aria-hidden />
    </IconButton>
  );
}
