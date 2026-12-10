# @usmansaleem10/triage-server

Framework-agnostic HTTP handler for the triage assistant, built on Hono and the Web `fetch` API.

- `POST /turn` streams server-sent events: `pre` (rules before the model), `token`, `result`, `error`, `done`
- OpenAI provider with strict JSON schema structured outputs derived from Zod (`store: false`), and the offline mock provider
- Request validation with Zod, body size limit, `cache-control: no-store`, and a logger that never receives bodies

```ts
import { createTriageHandler, providerFromEnv } from '@usmansaleem10/triage-server';

const { provider, model } = providerFromEnv(process.env); // OpenAI if OPENAI_API_KEY is set, else mock
const triage = createTriageHandler({ provider, model, basePath: '/api/triage' });

export const GET = (req: Request) => triage.fetch(req);
export const POST = (req: Request) => triage.fetch(req);
```

For Express, NestJS or Fastify, wrap `triage.fetch` with `getRequestListener` from `@hono/node-server`. See the [project README](https://github.com/usmansaleem10/er-triage-assistant#packages-and-integration).
