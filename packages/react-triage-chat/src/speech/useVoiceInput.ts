import { useCallback, useEffect, useRef, useState } from 'react';
import type { SpeechErrorCode, SpeechInputAdapter } from './types';

export interface VoiceInputState {
  readonly supported: boolean;
  readonly listening: boolean;
  readonly error: SpeechErrorCode | null;
  start: () => void;
  stop: () => void;
}

/**
 * Push-to-talk on top of a speech input adapter. `onTranscript` receives the live transcript
 * (interim and final) so the caller can show it in an editable field.
 */
export function useVoiceInput(
  adapter: SpeechInputAdapter,
  onTranscript: (text: string) => void,
  lang = 'en-GB',
): VoiceInputState {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<SpeechErrorCode | null>(null);
  const callback = useRef(onTranscript);
  useEffect(() => {
    callback.current = onTranscript;
  }, [onTranscript]);

  const start = useCallback(() => {
    if (!adapter.supported) return;
    setError(null);
    setListening(true);
    adapter.start(
      {
        onPartial: (text) => {
          callback.current(text);
        },
        onFinal: (text) => {
          callback.current(text);
        },
        onError: (code) => {
          if (code !== 'aborted' && code !== 'no-speech') setError(code);
        },
        onEnd: () => {
          setListening(false);
        },
      },
      { lang },
    );
  }, [adapter, lang]);

  const stop = useCallback(() => {
    adapter.stop();
  }, [adapter]);

  useEffect(
    () => () => {
      adapter.stop();
    },
    [adapter],
  );

  return { supported: adapter.supported, listening, error, start, stop };
}
