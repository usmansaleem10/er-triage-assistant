import { Mic, Square, Volume2, VolumeX } from 'lucide-react';
import { useEffect } from 'react';
import { useUI } from '../context';
import { format } from '../i18n/messages';
import type { SpeechInputAdapter } from '../speech/types';
import { useVoiceInput } from '../speech/useVoiceInput';
import { Button, cx, IconButton, Tooltip } from './ui';

export interface VoiceControlsProps {
  readonly input: SpeechInputAdapter;
  readonly outputSupported: boolean;
  readonly speak: boolean;
  readonly onSpeakChange: (speak: boolean) => void;
  readonly onTranscript: (text: string) => void;
  readonly lang?: string;
  readonly disabled?: boolean;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName);
}

/** Push-to-talk button (click to toggle, or hold Space outside text fields) and a speak-replies toggle. */
export function VoiceControls({
  input,
  outputSupported,
  speak,
  onSpeakChange,
  onTranscript,
  lang,
  disabled,
}: VoiceControlsProps) {
  const { t } = useUI();
  const voice = useVoiceInput(input, onTranscript, lang);

  const { start, stop, supported } = voice;
  useEffect(() => {
    if (!supported || disabled) return;
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || isTypingTarget(e.target)) return;
      e.preventDefault();
      start();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || isTypingTarget(e.target)) return;
      e.preventDefault();
      stop();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [start, stop, supported, disabled]);

  if (!voice.supported) {
    return (
      <p
        role="status"
        data-testid="voice-unsupported"
        className="rtc:rounded-md rtc:bg-warning-soft rtc:px-3 rtc:py-2 rtc:text-xs rtc:text-warning-text"
      >
        {t.voice.unsupported}
      </p>
    );
  }

  return (
    <div className="rtc:flex rtc:flex-wrap rtc:items-center rtc:gap-2" data-testid="voice-controls">
      <Tooltip label={t.voice.talkTooltip}>
        <Button
          variant={voice.listening ? 'danger' : 'outline'}
          aria-pressed={voice.listening}
          disabled={disabled}
          onClick={() => {
            if (voice.listening) voice.stop();
            else voice.start();
          }}
          className={cx(voice.listening && 'rtc:motion-safe:animate-rtc-pulse')}
        >
          {voice.listening ? (
            <Square className="rtc:size-4" aria-hidden />
          ) : (
            <Mic className="rtc:size-4" aria-hidden />
          )}
          {voice.listening ? t.voice.stop : t.voice.talk}
        </Button>
      </Tooltip>
      <span role="status" className="rtc:text-xs rtc:text-muted-foreground">
        {voice.listening
          ? t.voice.listening
          : voice.error
            ? format(t.voice.error, { error: voice.error })
            : t.voice.transcriptHint}
      </span>
      {outputSupported && (
        <IconButton
          label={t.voice.speakReplies}
          aria-pressed={speak}
          className="rtc:ms-auto"
          onClick={() => {
            onSpeakChange(!speak);
          }}
        >
          {speak ? (
            <Volume2 className="rtc:size-4" aria-hidden />
          ) : (
            <VolumeX className="rtc:size-4" aria-hidden />
          )}
        </IconButton>
      )}
    </div>
  );
}
