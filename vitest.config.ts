import react from '@vitejs/plugin-react';
import { defaultClientConditions, defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// Workspace packages expose a "source" export condition so tests run against TypeScript sources.
const resolve = { conditions: ['source', ...defaultClientConditions] };
const ssr = {
  resolve: { conditions: ['source', ...defaultServerConditions], externalConditions: ['source'] },
};

export default defineConfig({
  resolve,
  ssr,
  test: {
    projects: [
      {
        resolve,
        ssr,
        test: { name: 'core', environment: 'node', include: ['packages/triage-core/src/**/*.test.ts'] },
      },
      {
        resolve,
        ssr,
        test: { name: 'server', environment: 'node', include: ['packages/triage-server/src/**/*.test.ts'] },
      },
      {
        resolve,
        ssr,
        plugins: [react()],
        test: {
          name: 'react',
          environment: 'jsdom',
          include: ['packages/react-triage-chat/src/**/*.test.{ts,tsx}'],
          setupFiles: ['packages/react-triage-chat/test/setup.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text', 'html', 'json-summary'],
      include: ['packages/*/src/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}', '**/index.ts'],
      thresholds: {
        'packages/triage-core/src/**': { lines: 100, branches: 100, functions: 100, statements: 100 },
        'packages/triage-server/src/**': { lines: 90, branches: 80 },
        'packages/react-triage-chat/src/**': { lines: 80, branches: 70 },
      },
    },
  },
});
