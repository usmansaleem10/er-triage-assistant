// Post-processes the compiled stylesheet so nothing applies outside .rtc-root, then verifies it.
// Tailwind emits a universal-selector fallback for browsers without @property; scope it to the root.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const CSS_BUDGET_GZIP_BYTES = 12 * 1024;

const file = process.argv[2] ?? 'dist/styles.css';
let css = readFileSync(file, 'utf8');
css = css.replaceAll(
  '*,:before,:after,::backdrop{',
  '.rtc-root,.rtc-root *,.rtc-root :before,.rtc-root :after{',
);
writeFileSync(file, css);

const selectors = [...css.matchAll(/(?:^|[{}])([^{}@;]+)\{/g)]
  .map((m) => m[1].trim())
  .filter((s) => s && !/^(from|to|\d+%)(,\s*(from|to|\d+%))*$/.test(s));
const unscoped = selectors.filter((s) => !s.includes('rtc'));
if (css.includes(':root') || unscoped.length > 0) {
  console.error('Unscoped CSS found:', css.includes(':root') ? ':root' : '', unscoped.slice(0, 10));
  process.exit(1);
}
const gzip = gzipSync(css).length;
if (gzip > CSS_BUDGET_GZIP_BYTES) {
  console.error(
    `styles.css is ${String(gzip)} B gzipped, over the ${String(CSS_BUDGET_GZIP_BYTES)} B budget`,
  );
  process.exit(1);
}
console.log(
  `styles.css: ${String(selectors.length)} selectors, all scoped to .rtc-root, ${(gzip / 1024).toFixed(1)} kB gzipped`,
);
