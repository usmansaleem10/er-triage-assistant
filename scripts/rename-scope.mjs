// Renames the npm scope everywhere: package names, imports, docs and configs.
//   pnpm rename-scope @new-scope
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const config = JSON.parse(readFileSync('scope.config.json', 'utf8'));
const from = config.scope;
const to = process.argv[2];
if (!to || !/^@[a-z0-9-~][a-z0-9-._~]*$/.test(to)) {
  console.error('Usage: pnpm rename-scope @your-scope');
  process.exit(1);
}
const skip = new Set(['node_modules', 'dist', '.git', 'coverage', 'playwright-report', 'test-results']);
const exts = /\.(ts|tsx|js|mjs|json|md|yml|yaml|css)$/;
let changed = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (skip.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (exts.test(name) && name !== 'pnpm-lock.yaml') {
      const text = readFileSync(path, 'utf8');
      const next = text.replaceAll(`${from}/`, `${to}/`).replaceAll(`"scope": "${from}"`, `"scope": "${to}"`);
      if (next !== text) {
        writeFileSync(path, next);
        changed += 1;
      }
    }
  }
};
walk('.');
console.log(
  `Renamed ${from} to ${to} in ${String(changed)} files. Run pnpm install to refresh the lockfile.`,
);
