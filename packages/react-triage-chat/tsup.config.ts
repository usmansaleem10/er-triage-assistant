import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  dts: { compilerOptions: { customConditions: [] } },
  sourcemap: true,
  clean: true,
  target: 'es2022',
  // esbuild output keeps the 'use client' banner (rollup tree-shaking would drop it).
  treeshake: false,
  splitting: false,
  external: [
    'react',
    'react-dom',
    'react/jsx-runtime',
    'radix-ui',
    'lucide-react',
    'clsx',
    '@usmansaleem10/triage-core',
  ],
  banner: { js: "'use client';" },
});
