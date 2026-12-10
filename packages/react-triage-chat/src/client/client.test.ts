import type { TurnEvent } from '@usmansaleem10/triage-core';
import { describe, expect, it, vi } from 'vitest';
import { inProcessClient } from '../../test/helpers';
import { createTriageClient, readEventStream, TriageClientError } from './client';

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
}

describe('readEventStream', () => {
  it('parses events split across chunks, CRLF line endings and a trailing event', async () => {
    const events: TurnEvent[] = [];
    await readEventStream(
      streamOf([
        'event: token\ndata: {"te',
        'xt":"Hi "}\n\n',
        'event: token\r\ndata: {"text":"there"}\r\n\r\n',
        ': comment\n\n',
        'event: done\ndata: {}',
      ]),
      (e) => events.push(e),
    );
    expect(events).toEqual([
      { type: 'token', data: { text: 'Hi ' } },
      { type: 'token', data: { text: 'there' } },
      { type: 'done', data: {} },
    ]);
  });
});

describe('createTriageClient', () => {
  it('talks to the server handler', async () => {
    const client = inProcessClient();
    expect((await client.info()).provider.kind).toBe('mock');
    expect((await client.signIn('demo-patient')).patient.id).toBe('demo-patient');
    const events: string[] = [];
    await client.turn(
      {
        engine: 'triage',
        mode: 'triage',
        case: { unavailable: [] },
        pendingSlot: 'chiefComplaint',
        text: 'Cough',
      },
      (e) => events.push(e.type),
    );
    expect(events[0]).toBe('pre');
    expect(events.at(-1)).toBe('done');
  });

  it('throws a typed error for failed requests', async () => {
    const client = inProcessClient();
    await expect(client.signIn('nobody')).rejects.toBeInstanceOf(TriageClientError);
    await expect(
      client.turn(
        { engine: 'triage', mode: 'nope', case: {}, pendingSlot: null, text: 'x' },
        () => undefined,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('sends custom headers, strips a trailing slash and passes abort signals', async () => {
    const fetch = vi
      .fn()
      .mockImplementation(() => Promise.resolve(new Response('{"provider":{}}', { status: 200 })));
    const client = createTriageClient({
      endpoint: 'https://x.test/api/',
      fetch,
      headers: { authorization: 'Bearer t' },
    });
    const controller = new AbortController();
    await client.info(controller.signal);
    expect(fetch).toHaveBeenCalledWith(
      'https://x.test/api/info',
      expect.objectContaining({
        signal: controller.signal,
        headers: expect.objectContaining({ authorization: 'Bearer t' }),
      }),
    );
    await client.info();
    await client.signIn('p', controller.signal).catch(() => undefined);
    fetch.mockResolvedValueOnce(new Response(null, { status: 200 }));
    await expect(
      client.turn(
        { engine: 'patient', mode: 'patient', patientId: 'p', text: 'hi' },
        () => undefined,
        controller.signal,
      ),
    ).rejects.toThrow('status 200');
  });

  it('uses the global fetch by default', async () => {
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"patient":{"id":"p"}}', { status: 200 }));
    await createTriageClient({ endpoint: '/api' }).signIn('p');
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
