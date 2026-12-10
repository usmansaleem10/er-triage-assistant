export type SpeechErrorCode =
  'not-allowed' | 'no-speech' | 'network' | 'aborted' | 'audio-capture' | 'unknown';

export interface SpeechInputHandlers {
  /** Interim transcript for the current utterance (may change). */
  readonly onPartial: (text: string) => void;
  /** Final transcript for the utterance. */
  readonly onFinal: (text: string) => void;
  readonly onError: (error: SpeechErrorCode) => void;
  readonly onEnd: () => void;
}

/**
 * Speech-to-text adapter. The default uses the browser Web Speech API; a server speech-to-text model
 * can implement the same interface (record audio, upload, call onFinal).
 */
export interface SpeechInputAdapter {
  readonly supported: boolean;
  start(handlers: SpeechInputHandlers, options?: { readonly lang?: string }): void;
  stop(): void;
}

/** Text-to-speech adapter. The default uses the browser speechSynthesis API. */
export interface SpeechOutputAdapter {
  readonly supported: boolean;
  speak(text: string, options?: { readonly lang?: string }): void;
  cancel(): void;
}
