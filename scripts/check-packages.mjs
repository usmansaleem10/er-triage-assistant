// Verifies every publishable package as it would be published: publint on the packed tarball
// and @arethetypeswrong/cli on the packed types. Run after `pnpm build:packages`.
import { execFileSync } from 'node:child_process';

const packages = [
  { dir: 'packages/triage-core', exclude: [] },
  { dir: 'packages/triage-server', exclude: [] },
  // CSS entry points have no type declarations by design.
  { dir: 'packages/react-triage-chat', exclude: ['styles.css'] },
];

const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });

for (const pkg of packages) {
  console.log(`\n=== ${pkg.dir} ===`);
  run('pnpm', ['exec', 'publint', pkg.dir, '--pack', 'pnpm', '--strict']);
  const exclude = pkg.exclude.length > 0 ? ['--exclude-entrypoints', ...pkg.exclude] : [];
  run('pnpm', ['exec', 'attw', '--pack', pkg.dir, '--profile', 'esm-only', ...exclude]);
}
console.log('\nAll packages pass publint and attw.');
