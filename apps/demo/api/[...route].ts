// Vercel serverless function (Node.js runtime, Web-standard handlers): serves the triage API under /api.
import { createTriageHandler, providerFromEnv } from '@usmansaleem10/triage-server';

const { provider, model } = providerFromEnv(process.env);
const app = createTriageHandler({ provider, model, basePath: '/api' });

const handle = (request: Request): Response | Promise<Response> => app.fetch(request);

export const GET = handle;
export const POST = handle;
