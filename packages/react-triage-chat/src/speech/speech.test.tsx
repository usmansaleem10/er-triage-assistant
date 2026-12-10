import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeSpeechInput } from '../../test/helpers';
import { useVoiceInput } from './useVoiceInput';
import type { RecognitionLike, SpeechWindow } from './webSpeech';
import { createWebSpeechInput, createWebSpeechOutput } from './webSpeech';

function fakeWindow() {
  const instances: RecognitionLike[] = [];
  class FakeRecognition implements RecognitionLike {
    lang = '';
    continuous = false;
    interimResults = false;
    onresult: RecognitionLike['onresult'] = null;
    onerror: RecognitionLike['onerror'] = null;
    onend: RecognitionLike['onend'] = null;
    start = vi.fn();
    stop = vi.fn(() => this.onend?.());
    constructor() {
      instances.push(this);
    }
  }
  return { win: { webkitSpeechRecognition: FakeRecognition } satisfies SpeechWindow, instances };
}

const result = (transcript: string, isFinal: boolean) => Object.assign([{ transcript }], { isFinal });

describe('Web Speech input adapter', () => {
  it('reports unsupported browsers', () => {
    const input = createWebSpeechInput({});
    expect(input.supported).toBe(false);
    const handlers = { onPartial: vi.fn(), onFinal: vi.fn(), onError: vi.fn(), onEnd: vi.fn() };
    input.start(handlers);
    expect(handlers.onError).toHaveBeenCalledWith('unknown');
    expect(handlers.onEnd).toHaveBeenCalled();
    input.stop();
  });

  it('streams interim and final transcripts and maps errors', () => {
    const { win, instances } = fakeWindow();
    const input = createWebSpeechInput(win);
    expect(input.supported).toBe(true);
    const handlers = { onPartial: vi.fn(), onFinal: vi.fn(), onError: vi.fn(), onEnd: vi.fn() };
    input.start(handlers, { lang: 'de-DE' });
    const rec = instances[0]!;
    expect(rec).toMatchObject({ lang: 'de-DE', continuous: true, interimResults: true });
    expect(rec.start).toHaveBeenCalled();
    rec.onresult?.({ resultIndex: 0, results: { length: 1, 0: result('sats eighty', false) } });
    expect(handlers.onPartial).toHaveBeenLastCalledWith('sats eighty');
    rec.onresult?.({
      resultIndex: 0,
      results: { length: 2, 0: result('sats 88', true), 1: result('heart', false) },
    });
    expect(handlers.onFinal).toHaveBeenLastCalledWith('sats 88');
    expect(handlers.onPartial).toHaveBeenLastCalledWith('sats 88 heart');
    rec.onresult?.({ resultIndex: 0, results: { length: 1, 0: undefined } });
    rec.onerror?.({ error: 'service-not-allowed' });
    rec.onerror?.({ error: 'network' });
    rec.onerror?.({ error: 'weird' });
    expect(handlers.onError.mock.calls.map((c) => c[0])).toEqual(['not-allowed', 'network', 'unknown']);
    input.start(handlers);
    expect(rec.stop).toHaveBeenCalled();
    expect(handlers.onEnd).toHaveBeenCalled();
    input.stop();
    expect(instances[1]?.stop).toHaveBeenCalled();
  });

  it('defaults to en-GB and the global window', () => {
    const { win, instances } = fakeWindow();
    createWebSpeechInput(win).start({
      onPartial: vi.fn(),
      onFinal: vi.fn(),
      onError: vi.fn(),
      onEnd: vi.fn(),
    });
    expect(instances[0]?.lang).toBe('en-GB');
    expect(createWebSpeechInput().supported).toBe(false);
    expect(createWebSpeechOutput().supported).toBe(false);
  });
});

describe('Web Speech output adapter', () => {
  it('speaks with the language and cancels', () => {
    const synth = { speak: vi.fn(), cancel: vi.fn() };
    class Utterance {
      lang = '';
      rate = 0;
      constructor(public text: string) {}
    }
    const out = createWebSpeechOutput({ speechSynthesis: synth, SpeechSynthesisUtterance: Utterance });
    expect(out.supported).toBe(true);
    out.speak('Hello', { lang: 'ur-PK' });
    expect(synth.speak).toHaveBeenCalledWith(expect.objectContaining({ text: 'Hello', lang: 'ur-PK' }));
    out.speak('Again');
    expect(synth.speak).toHaveBeenLastCalledWith(expect.objectContaining({ lang: 'en-GB' }));
    out.cancel();
    expect(synth.cancel).toHaveBeenCalledTimes(3);
    const none = createWebSpeechOutput({});
    none.speak('x');
    none.cancel();
  });
});

describe('useVoiceInput', () => {
  it('tracks listening state, forwards transcripts and ignores benign errors', () => {
    const adapter = fakeSpeechInput();
    const onTranscript = vi.fn();
    const { result, unmount } = renderHook(() => useVoiceInput(adapter, onTranscript));
    expect(result.current.supported).toBe(true);
    act(() => {
      result.current.start();
    });
    expect(result.current.listening).toBe(true);
    act(() => {
      adapter.emit('chest', false);
      adapter.emit('chest pain');
    });
    expect(onTranscript.mock.calls.map((c) => c[0])).toEqual(['chest', 'chest pain']);
    act(() => {
      adapter.fail('not-allowed');
    });
    expect(result.current.error).toBe('not-allowed');
    act(() => {
      result.current.stop();
    });
    expect(result.current.listening).toBe(false);
    unmount();
  });

  it('does nothing when unsupported', () => {
    const adapter = fakeSpeechInput(false);
    const { result } = renderHook(() => useVoiceInput(adapter, vi.fn()));
    act(() => {
      result.current.start();
    });
    expect(result.current.listening).toBe(false);
    expect(adapter.started).toBe(0);
  });
});
