import type { ModelProvider } from '@usmansaleem10/triage-core';
import { createMockProvider } from '@usmansaleem10/triage-core';
import { createOpenAIProvider } from './providers/openai';

export const DEFAULT_OPENAI_MODEL = 'gpt-4.1-mini';

/** Picks the OpenAI provider when OPENAI_API_KEY is set, otherwise the offline mock provider. */
export function providerFromEnv(env: Record<string, string | undefined>): {
  provider: ModelProvider;
  model: string | null;
} {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey) return { provider: createMockProvider(), model: null };
  const configured = env.OPENAI_MODEL?.trim();
  const model = configured && configured.length > 0 ? configured : DEFAULT_OPENAI_MODEL;
  return { provider: createOpenAIProvider({ apiKey, model }), model };
}
