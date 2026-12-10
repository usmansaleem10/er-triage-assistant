import type { ServerInfo, SignInResponse, TurnEvent, TurnRequest } from '@usmansaleem10/triage-core';

export interface TriageClientOptions {
  /** Base URL where the triage-server handler is mounted, e.g. "/api" or "https://example.org/triage". */
  readonly endpoint: string;
  readonly fetch?: typeof fetch;
  readonly headers?: Record<string, string>;
}

export interface TriageClient {
  info(signal?: AbortSignal): Promise<ServerInfo>;
  signIn(patientId: string, signal?: AbortSignal): Promise<SignInResponse>;
  /** Streams one turn. Resolves after the "done" event or rejects on network and protocol errors. */
  turn(request: TurnRequest, onEvent: (event: TurnEvent) => void, signal?: AbortSignal): Promise<void>;
}

export class TriageClientError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'TriageClientError';
  }
}

/** Parses a text/event-stream body and calls `onEvent` for every complete event. */
export async function readEventStream(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: TurnEvent) => void,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const flush = (block: string): void => {
    let type = 'message';
    const data: string[] = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) type = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    }
    if (data.length === 0) return;
    onEvent({ type, data: JSON.parse(data.join('\n')) as unknown } as TurnEvent);
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
    let index = buffer.indexOf('\n\n');
    while (index !== -1) {
      flush(buffer.slice(0, index));
      buffer = buffer.slice(index + 2);
      index = buffer.indexOf('\n\n');
    }
  }
  if (buffer.trim()) flush(buffer);
}

export function createTriageClient(options: TriageClientOptions): TriageClient {
  const base = options.endpoint.replace(/\/$/, '');
  const doFetch = options.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));
  const json = async <T>(path: string, init: RequestInit): Promise<T> => {
    const res = await doFetch(`${base}${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...options.headers },
    });
    if (!res.ok) throw new TriageClientError(`Request failed with status ${String(res.status)}`, res.status);
    return (await res.json()) as T;
  };
  return {
    info: (signal) => json<ServerInfo>('/info', signal ? { method: 'GET', signal } : { method: 'GET' }),
    signIn: (patientId, signal) =>
      json<SignInResponse>('/patient/sign-in', {
        method: 'POST',
        body: JSON.stringify({ patientId }),
        ...(signal ? { signal } : {}),
      }),
    turn: async (request, onEvent, signal) => {
      const res = await doFetch(`${base}/turn`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'text/event-stream', ...options.headers },
        body: JSON.stringify(request),
        ...(signal ? { signal } : {}),
      });
      if (!res.ok || !res.body)
        throw new TriageClientError(`Request failed with status ${String(res.status)}`, res.status);
      await readEventStream(res.body, onEvent);
    },
  };
}
