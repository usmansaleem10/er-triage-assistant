import { createTriageHandler } from '@usmansaleem10/triage-server';
import type { TriageHandlerOptions } from '@usmansaleem10/triage-server';
import { createTriageClient } from '../src/client/client';
import type { SpeechInputAdapter, SpeechInputHandlers, SpeechOutputAdapter } from '../src/speech/types';

/** A client wired to the real server handler, in process, with the mock provider. */
export function inProcessClient(options: TriageHandlerOptions = {}) {
  const app = createTriageHandler({
    basePath: '/api',
    now: () => new Date('2026-12-10T09:00:00Z'),
    ...options,
  });
  return createTriageClient({
    endpoint: '/api',
    fetch: (input, init) => Promise.resolve(app.request(String(input), init)),
  });
}

export function fakeSpeechInput(supported = true) {
  let handlers: SpeechInputHandlers | null = null;
  const adapter: SpeechInputAdapter & {
    emit: (text: string, final?: boolean) => void;
    fail: (code: 'not-allowed') => void;
    started: number;
  } = {
    supported,
    started: 0,
    start(h) {
      handlers = h;
      adapter.started += 1;
    },
    stop() {
      handlers?.onEnd();
      handlers = null;
    },
    emit(text, final = true) {
      if (final) handlers?.onFinal(text);
      else handlers?.onPartial(text);
    },
    fail(code) {
      handlers?.onError(code);
    },
  };
  return adapter;
}

export function fakeSpeechOutput(): SpeechOutputAdapter & { spoken: string[] } {
  const spoken: string[] = [];
  return { supported: true, spoken, speak: (text) => spoken.push(text), cancel: () => undefined };
}
