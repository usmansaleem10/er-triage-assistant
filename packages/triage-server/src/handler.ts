import type {
  HospitalDirectory,
  ModeDefinition,
  ModelProvider,
  PatientRecord,
  ServerInfo,
  TurnEvent,
  TurnResult,
} from '@usmansaleem10/triage-core';
import {
  chunkText,
  createDemoPatient,
  createMockProvider,
  createModeRegistry,
  DEFAULT_MODES,
  DEMO_DIRECTORY,
  runPatientTurn,
  runTriageTurn,
  SignInRequestSchema,
  summarizeMode,
  TurnRequestSchema,
} from '@usmansaleem10/triage-core';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { streamSSE } from 'hono/streaming';

export interface RequestLogEntry {
  readonly method: string;
  readonly path: string;
  readonly status: number;
  readonly durationMs: number;
}

export interface TriageHandlerOptions {
  /** Model provider. Defaults to the offline mock provider. */
  readonly provider?: ModelProvider;
  /** Model name reported by /info (display only). */
  readonly model?: string | null;
  /** Modes to serve. Defaults to the three built-in modes. */
  readonly modes?: readonly ModeDefinition[];
  /** Path prefix when the app is not mounted at the root, e.g. "/api". */
  readonly basePath?: string;
  /** Delay between streamed chunks, purely cosmetic. Defaults to 0. */
  readonly streamDelayMs?: number;
  /** Looks up a patient for patient mode. Defaults to the synthetic demo patient. */
  readonly getPatient?: (
    id: string,
    now: Date,
  ) => PatientRecord | undefined | Promise<PatientRecord | undefined>;
  readonly directory?: HospitalDirectory;
  readonly now?: () => Date;
  /** Maximum request body size in bytes. Defaults to 32 KiB. */
  readonly maxBodyBytes?: number;
  /**
   * Called once per request with method, path, status and duration. Request and response bodies are
   * never passed to the logger, so clinical text and identifiers cannot end up in logs.
   */
  readonly log?: (entry: RequestLogEntry) => void;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function defaultGetPatient(id: string, now: Date): PatientRecord | undefined {
  return id === 'demo-patient' ? createDemoPatient(now) : undefined;
}

/**
 * Creates a framework-agnostic handler (a Hono app). Use `app.fetch` with any Web-standard runtime,
 * or mount it in Node, Express, Fastify or NestJS through `@hono/node-server`'s `getRequestListener`.
 *
 * Routes: GET /health, GET /info, POST /patient/sign-in, POST /turn (text/event-stream).
 */
export function createTriageHandler(options: TriageHandlerOptions = {}) {
  const provider = options.provider ?? createMockProvider();
  const registry = createModeRegistry(options.modes ?? DEFAULT_MODES);
  const getPatient = options.getPatient ?? defaultGetPatient;
  const directory = options.directory ?? DEMO_DIRECTORY;
  const now = options.now ?? (() => new Date());
  const delay = options.streamDelayMs ?? 0;

  const app = new Hono().basePath(options.basePath ?? '/');

  app.use('*', async (c, next) => {
    const started = Date.now();
    await next();
    c.header('cache-control', 'no-store');
    c.header('x-content-type-options', 'nosniff');
    options.log?.({
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: Date.now() - started,
    });
  });
  app.use(
    '*',
    bodyLimit({
      maxSize: options.maxBodyBytes ?? 32 * 1024,
      onError: (c) => c.json({ error: 'Request body too large' }, 413),
    }),
  );

  app.get('/health', (c) => c.json({ ok: true }));

  app.get('/info', (c) => {
    const info: ServerInfo = {
      provider: { id: provider.id, label: provider.label, kind: provider.kind },
      model: options.model ?? null,
      modes: registry.modes.map(summarizeMode),
    };
    return c.json(info);
  });

  app.post('/patient/sign-in', async (c) => {
    const parsed = SignInRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'Invalid request' }, 400);
    const patient = await getPatient(parsed.data.patientId, now());
    if (!patient) return c.json({ error: 'Unknown patient' }, 404);
    return c.json({ patient });
  });

  app.post('/turn', async (c) => {
    const parsed = TurnRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      return c.json(
        { error: 'Invalid request', issues: parsed.error.issues.map((i) => i.path.join('.')) },
        400,
      );
    const request = parsed.data;
    const mode = registry.get(request.mode);
    if (mode?.engine !== request.engine) return c.json({ error: 'Unknown mode' }, 400);
    const patient = request.engine === 'patient' ? await getPatient(request.patientId, now()) : undefined;
    if (request.engine === 'patient' && !patient) return c.json({ error: 'Unknown patient' }, 404);

    return streamSSE(c, async (stream) => {
      const send = async (event: TurnEvent): Promise<void> => {
        await stream.writeSSE({ event: event.type, data: JSON.stringify(event.data) });
      };
      try {
        let result: TurnResult;
        if (request.engine === 'triage') {
          const pre: TurnEvent[] = [];
          result = await runTriageTurn(
            {
              mode,
              case: request.case,
              pendingSlot: request.pendingSlot,
              editSlot: request.editSlot ?? null,
              text: request.text,
            },
            provider,
            { onPreModel: (snapshot) => pre.push({ type: 'pre', data: snapshot }) },
          );
          for (const event of pre) await send(event);
        } else if (patient) {
          result = await runPatientTurn(
            {
              mode,
              patient,
              directory,
              text: request.text,
              context: request.context.departmentId ? { departmentId: request.context.departmentId } : {},
              now: now(),
            },
            provider,
          );
        } else {
          throw new Error('unreachable');
        }
        const message = result.kind === 'triage' ? result.message : result.reply.text;
        for (const chunk of chunkText(message)) {
          await send({ type: 'token', data: { text: chunk } });
          if (delay > 0) await sleep(delay);
        }
        await send({ type: 'result', data: result });
      } catch {
        await send({ type: 'error', data: { message: 'The turn could not be completed.' } });
      }
      await send({ type: 'done', data: {} });
    });
  });

  app.notFound((c) => c.json({ error: 'Not found' }, 404));
  return app;
}

/** The Hono app returned by createTriageHandler. Use `.fetch` or mount it with @hono/node-server. */
export type TriageHandler = ReturnType<typeof createTriageHandler>;
