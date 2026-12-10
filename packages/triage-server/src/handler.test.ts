import type { TurnEvent } from '@usmansaleem10/triage-core';
import { createScriptedProvider, emptyCase, emptyExtraction } from '@usmansaleem10/triage-core';
import { describe, expect, it, vi } from 'vitest';
import { createTriageHandler } from './handler';

function parseSse(text: string): TurnEvent[] {
  return text
    .split('\n\n')
    .filter((block) => block.trim())
    .map((block) => {
      const type = /event: (\w+)/.exec(block)?.[1] ?? '';
      const data = block
        .split('\n')
        .filter((l) => l.startsWith('data: '))
        .map((l) => l.slice(6))
        .join('\n');
      return { type, data: JSON.parse(data) } as TurnEvent;
    });
}

const post = (app: ReturnType<typeof createTriageHandler>, path: string, body: unknown) =>
  app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

describe('triage handler', () => {
  const app = createTriageHandler({ now: () => new Date('2026-12-10T09:00:00Z') });

  it('reports health and info with the mock provider and the three modes', async () => {
    expect(await (await app.request('/health')).json()).toEqual({ ok: true });
    const res = await app.request('/info');
    expect(res.headers.get('cache-control')).toBe('no-store');
    const info = (await res.json()) as {
      provider: { kind: string };
      modes: { id: string; systemPrompt?: string }[];
      model: null;
    };
    expect(info.provider.kind).toBe('mock');
    expect(info.model).toBeNull();
    expect(info.modes.map((m) => m.id)).toEqual(['triage', 'voice-triage', 'patient']);
    expect(info.modes[0]?.systemPrompt).toBeUndefined();
  });

  it('streams a triage turn: pre-model rules, tokens, result, done', async () => {
    const res = await post(app, '/turn', {
      engine: 'triage',
      mode: 'triage',
      case: { ...emptyCase(), chiefComplaint: 'Dyspnoea', ageYears: 70 },
      pendingSlot: 'breathing',
      text: 'not breathing',
    });
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    const events = parseSse(await res.text());
    expect(events.map((e) => e.type)[0]).toBe('pre');
    expect(events.at(-2)?.type).toBe('result');
    expect(events.at(-1)?.type).toBe('done');
    const pre = events[0];
    expect(pre?.type === 'pre' && pre.data.resolution.immediate).toBe(true);
    const tokens = events.flatMap((e) => (e.type === 'token' ? [e.data.text] : [])).join('');
    const result = events.at(-2);
    expect(result?.type === 'result' && result.data.kind === 'triage' && result.data.message).toBe(tokens);
    expect(result?.type === 'result' && result.data.kind === 'triage' && result.data.resolution.level).toBe(
      1,
    );
  });

  it('streams a patient turn and intercepts red flags', async () => {
    const ok = parseSse(
      await (
        await post(app, '/turn', {
          engine: 'patient',
          mode: 'patient',
          patientId: 'demo-patient',
          text: 'Show my lab reports',
          context: { departmentId: 'gp' },
        })
      ).text(),
    );
    const okResult = ok.find((e) => e.type === 'result');
    expect(okResult?.type === 'result' && okResult.data.kind === 'patient' && okResult.data.intent).toBe(
      'list-reports',
    );
    const flag = parseSse(
      await (
        await post(app, '/turn', {
          engine: 'patient',
          mode: 'patient',
          patientId: 'demo-patient',
          text: "I can't breathe",
        })
      ).text(),
    );
    const flagResult = flag.find((e) => e.type === 'result');
    expect(
      flagResult?.type === 'result' &&
        flagResult.data.kind === 'patient' &&
        flagResult.data.escalation?.title,
    ).toBe('Call 112 now');
  });

  it('signs in the demo patient and rejects unknown ones', async () => {
    const res = await post(app, '/patient/sign-in', { patientId: 'demo-patient' });
    expect(((await res.json()) as { patient: { id: string } }).patient.id).toBe('demo-patient');
    expect((await post(app, '/patient/sign-in', { patientId: 'someone' })).status).toBe(404);
    expect((await post(app, '/patient/sign-in', { nope: 1 })).status).toBe(400);
    expect((await app.request('/patient/sign-in', { method: 'POST', body: 'not json' })).status).toBe(400);
  });

  it('validates turn requests', async () => {
    expect(
      (await post(app, '/turn', { engine: 'triage', mode: 'triage', case: {}, pendingSlot: null, text: '' }))
        .status,
    ).toBe(400);
    expect(
      (await post(app, '/turn', { engine: 'triage', mode: 'nope', case: {}, pendingSlot: null, text: 'x' }))
        .status,
    ).toBe(400);
    expect(
      (
        await post(app, '/turn', {
          engine: 'triage',
          mode: 'patient',
          case: {},
          pendingSlot: null,
          text: 'x',
        })
      ).status,
    ).toBe(400);
    expect(
      (await post(app, '/turn', { engine: 'patient', mode: 'patient', patientId: 'x', text: 'hi' })).status,
    ).toBe(404);
    expect(
      (
        await post(app, '/turn', {
          engine: 'triage',
          mode: 'triage',
          case: { name: 'x' },
          pendingSlot: null,
          text: 'x',
        })
      ).status,
    ).toBe(400);
    expect((await app.request('/nope')).status).toBe(404);
  });

  it('rejects oversized bodies', async () => {
    const small = createTriageHandler({ maxBodyBytes: 100 });
    const res = await post(small, '/turn', {
      engine: 'triage',
      mode: 'triage',
      case: {},
      pendingSlot: null,
      text: 'x'.repeat(500),
    });
    expect(res.status).toBe(413);
  });

  it('logs only method, path, status and duration, never bodies', async () => {
    const log = vi.fn();
    const logged = createTriageHandler({ log, basePath: '/api' });
    await post(logged, '/api/turn', {
      engine: 'triage',
      mode: 'triage',
      case: {},
      pendingSlot: 'chiefComplaint',
      text: 'Frau Anna Schmidt, chest pain',
    });
    expect(log).toHaveBeenCalledOnce();
    const entry = log.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(Object.keys(entry).sort()).toEqual(['durationMs', 'method', 'path', 'status']);
    expect(JSON.stringify(entry)).not.toContain('Schmidt');
  });

  it('sends an error event when the pipeline throws, and streams with a delay', async () => {
    const provider = createScriptedProvider({
      triage: [{ extracted: emptyExtraction(), acuity: null, note: null }],
    });
    const throwing = createTriageHandler({
      provider,
      getPatient: () => {
        throw new Error('db down');
      },
    });
    await expect(post(throwing, '/patient/sign-in', { patientId: 'x' })).resolves.toHaveProperty(
      'status',
      500,
    );
    const slow = createTriageHandler({ provider, streamDelayMs: 1 });
    const events = parseSse(
      await (
        await post(slow, '/turn', {
          engine: 'triage',
          mode: 'triage',
          case: {},
          pendingSlot: 'chiefComplaint',
          text: 'Cough',
        })
      ).text(),
    );
    expect(events.some((e) => e.type === 'token')).toBe(true);
    const broken = createTriageHandler({
      provider: { ...provider, triageTurn: () => Promise.resolve(null) },
      modes: [{ ...(await import('@usmansaleem10/triage-core')).TRIAGE_MODE, slotPlan: [] }],
    });
    const ev = parseSse(
      await (
        await post(broken, '/turn', {
          engine: 'triage',
          mode: 'triage',
          case: {},
          pendingSlot: 'chiefComplaint',
          text: 'Cough',
        })
      ).text(),
    );
    expect(ev.at(-1)?.type).toBe('done');
    const err = parseSse(
      await (
        await post(
          createTriageHandler({
            modes: [{ ...(await import('@usmansaleem10/triage-core')).TRIAGE_MODE, slotPlan: [] }],
          }),
          '/turn',
          {
            engine: 'triage',
            mode: 'triage',
            case: {},
            pendingSlot: null,
            editSlot: 'spo2',
            text: '90',
          },
        )
      ).text(),
    );
    expect(err.map((e) => e.type)).toContain('error');
  });
});
