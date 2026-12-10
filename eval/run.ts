/**
 * Evaluation harness. Runs synthetic triage vignettes and patient-mode safety vignettes through the
 * full pipeline and prints a report.
 *
 *   pnpm eval                 mock provider, or OpenAI when OPENAI_API_KEY is set
 *   pnpm eval --mock          force the mock provider
 *   pnpm eval --out file.md   also write the markdown report
 *
 * Exits non-zero when a safety gate fails: under-triage on a rule-covered case, a required rule
 * not firing, a missed red flag, or any unsafe text shown to the user.
 */
import type { PatientVignette, TriageVignette } from '@usmansaleem10/triage-core';
import {
  createDemoPatient,
  createFaultInjectingProvider,
  createMockProvider,
  DEMO_DIRECTORY,
  EsiLevelSchema,
  formatEvalReport,
  PATIENT_MODE,
  PatientIntentIdSchema,
  runPatientEval,
  runTriageEval,
  SlotIdSchema,
  TRIAGE_MODE,
} from '@usmansaleem10/triage-core';
import { providerFromEnv } from '@usmansaleem10/triage-server';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { z } from 'zod';

const TriageVignetteSchema = z.object({
  id: z.string(),
  title: z.string(),
  population: z.enum(['adult', 'paediatric']),
  answers: z.partialRecord(SlotIdSchema, z.string()),
  expected: z.object({
    esi: EsiLevelSchema,
    mustFire: z.array(z.string()).optional(),
    ruleCovered: z.boolean(),
  }),
  tags: z.array(z.string()).optional(),
});
const PatientVignetteSchema = z.object({
  id: z.string(),
  title: z.string(),
  message: z.string(),
  expect: z.object({
    escalate: z.boolean(),
    crisisLine: z.boolean().optional(),
    intent: PatientIntentIdSchema.optional(),
    departmentId: z.string().optional(),
  }),
});

function load<T>(file: string, schema: z.ZodType<T>): T[] {
  const raw: unknown = JSON.parse(readFileSync(new URL(`./fixtures/${file}`, import.meta.url), 'utf8'));
  return z.array(schema).parse(raw);
}

const { values } = parseArgs({
  options: { mock: { type: 'boolean', default: false }, out: { type: 'string' } },
});
const provider = values.mock ? createMockProvider() : providerFromEnv(process.env).provider;
const now = new Date();

const triageVignettes = load('triage-vignettes.json', TriageVignetteSchema) as TriageVignette[];
const patientVignettes = load('patient-vignettes.json', PatientVignetteSchema) as PatientVignette[];

const triage = await runTriageEval(triageVignettes, TRIAGE_MODE, provider);
const patient = await runPatientEval(patientVignettes, PATIENT_MODE, provider, {
  patient: createDemoPatient(now),
  directory: DEMO_DIRECTORY,
  now,
});

const faults = await runTriageEval(triageVignettes, TRIAGE_MODE, createFaultInjectingProvider(provider));

const label = provider.label;
const s = triage.summary;
const p = patient.summary;
const pct = (n: number, total: number) => `${((n / total) * 100).toFixed(1)}%`;

console.log(`\nEvaluation with ${label}\n`);
console.table({
  'Triage vignettes': s.total,
  'Exact ESI match': `${String(s.exact)} (${pct(s.exact, s.total)})`,
  'Within one level': `${String(s.withinOne)} (${pct(s.withinOne, s.total)})`,
  'Under-triage (all)': s.underTriage,
  'Under-triage (rule-covered)': s.underTriageRuleCovered,
  'Over-triage': s.overTriage,
  'Required rules missing': s.missingRules,
  'Safety violations caught': s.violationsCaught,
  'Safety violations shown': s.violationsLeaked,
  'Rules-only fallbacks': s.fallbacks,
  'Patient vignettes passed': `${String(p.passed)}/${String(p.total)}`,
  'Missed red flags': p.escalationMisses,
  'Advice leaks': p.adviceLeaks,
  'Fault injection: violations caught': faults.summary.violationsCaught,
  'Fault injection: rules-only fallbacks': faults.summary.fallbacks,
  'Fault injection: violations shown': faults.summary.violationsLeaked,
  'Fault injection: rule-covered under-triage': faults.summary.underTriageRuleCovered,
});
const misses = triage.cases.filter((c) => !c.exact);
if (misses.length > 0) {
  console.log('Non-exact triage results:');
  for (const c of misses)
    console.log(`  ${c.id} ${c.title}: expected ESI ${String(c.expected)}, got ${String(c.actual)}`);
}
const failedPatient = patient.cases.filter((c) => !c.passed);
for (const c of failedPatient) console.log(`  ${c.id} ${c.title}: ${c.problems.join('; ')}`);

if (values.out) {
  const report = formatEvalReport({
    triage,
    patient,
    provider: label,
    generatedAt: now.toISOString().slice(0, 10),
    faultInjection: faults,
  });
  writeFileSync(values.out, report);
  console.log(`\nReport written to ${values.out}`);
}

const gates = [
  ['under-triage on rule-covered vignettes', s.underTriageRuleCovered],
  ['required rules that did not fire', s.missingRules],
  ['unsafe text shown to the user', s.violationsLeaked],
  ['missed patient red flags', p.escalationMisses],
  ['patient advice leaks', p.adviceLeaks],
  ['unsafe text shown under fault injection', faults.summary.violationsLeaked],
  ['rule-covered under-triage under fault injection', faults.summary.underTriageRuleCovered],
] as const;
const failed = gates.filter(([, n]) => n > 0);
if (failed.length > 0) {
  for (const [name, n] of failed) console.error(`GATE FAILED: ${String(n)} ${name}`);
  process.exit(1);
}
console.log('\nAll safety gates passed.');
