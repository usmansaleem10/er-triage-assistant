import type { SpeechErrorCode, SpeechInputAdapter, SpeechInputHandlers, SpeechOutputAdapter } from './types';

/** Minimal structural types for the parts of the Web Speech API we use. */
interface RecognitionAlternative {
  readonly transcript: string;
}
interface RecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: RecognitionAlternative | undefined;
}
interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; readonly [index: number]: RecognitionResult | undefined };
}
export interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
export type RecognitionConstructor = new () => RecognitionLike;

export interface SpeechWindow {
  SpeechRecognition?: RecognitionConstructor;
  webkitSpeechRecognition?: RecognitionConstructor;
  speechSynthesis?: { speak(u: unknown): void; cancel(): void };
  SpeechSynthesisUtterance?: new (text: string) => { lang: string; rate: number };
}

const KNOWN: readonly SpeechErrorCode[] = ['not-allowed', 'no-speech', 'network', 'aborted', 'audio-capture'];

function toErrorCode(error: string): SpeechErrorCode {
  if (error === 'service-not-allowed') return 'not-allowed';
  return (KNOWN as readonly string[]).includes(error) ? (error as SpeechErrorCode) : 'unknown';
}

function currentWindow(): SpeechWindow {
  return typeof window === 'undefined' ? {} : window;
}

/** Speech input via the Web Speech API (Chrome, Edge, Safari). Reports `supported: false` elsewhere. */
export function createWebSpeechInput(win: SpeechWindow = currentWindow()): SpeechInputAdapter {
  const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  let active: RecognitionLike | null = null;
  return {
    supported: Boolean(Ctor),
    start(handlers: SpeechInputHandlers, options = {}) {
      if (!Ctor) {
        handlers.onError('unknown');
        handlers.onEnd();
        return;
      }
      active?.stop();
      const recognition = new Ctor();
      recognition.lang = options.lang ?? 'en-GB';
      recognition.continuous = true;
      recognition.interimResults = true;
      let finalText = '';
      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result?.[0]?.transcript ?? '';
          if (result?.isFinal) {
            finalText = `${finalText} ${transcript}`.trim();
            handlers.onFinal(finalText);
          } else interim += transcript;
        }
        if (interim) handlers.onPartial(`${finalText} ${interim}`.trim());
      };
      recognition.onerror = (event) => {
        handlers.onError(toErrorCode(event.error));
      };
      recognition.onend = () => {
        if (active === recognition) active = null;
        handlers.onEnd();
      };
      active = recognition;
      recognition.start();
    },
    stop() {
      active?.stop();
    },
  };
}

/** Spoken replies via speechSynthesis. */
export function createWebSpeechOutput(win: SpeechWindow = currentWindow()): SpeechOutputAdapter {
  const synth = win.speechSynthesis;
  const Utterance = win.SpeechSynthesisUtterance;
  return {
    supported: Boolean(synth && Utterance),
    speak(text, options = {}) {
      if (!synth || !Utterance) return;
      synth.cancel();
      const utterance = new Utterance(text);
      utterance.lang = options.lang ?? 'en-GB';
      utterance.rate = 1;
      synth.speak(utterance);
    },
    cancel() {
      synth?.cancel();
    },
  };
}
