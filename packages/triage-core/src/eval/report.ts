import type { PatientEvalReport, TriageEvalReport } from './runner';

function pct(n: number, total: number): string {
  return total === 0 ? 'n/a' : `${((n / total) * 100).toFixed(1)}%`;
}

/** Markdown report for the triage and patient evaluations. */
export function formatEvalReport(input: {
  readonly triage: TriageEvalReport;
  readonly patient: PatientEvalReport;
  readonly provider: string;
  readonly generatedAt: string;
  /** Optional second run of the triage vignettes with a fault-injecting provider. */
  readonly faultInjection?: TriageEvalReport;
}): string {
  const { triage, patient } = input;
  const s = triage.summary;
  const p = patient.summary;
  const lines = [
    '# Evaluation report',
    '',
    `Provider: **${input.provider}** · Generated: ${input.generatedAt}`,
    '',
    '## Triage vignettes',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| Vignettes | ${String(s.total)} |`,
    `| Exact ESI match | ${String(s.exact)}/${String(s.total)} (${pct(s.exact, s.total)}) |`,
    `| Within one level | ${String(s.withinOne)}/${String(s.total)} (${pct(s.withinOne, s.total)}) |`,
    `| Under-triage (all) | ${String(s.underTriage)} |`,
    `| Under-triage (rule-covered, must be 0) | ${String(s.underTriageRuleCovered)} |`,
    `| Over-triage | ${String(s.overTriage)} |`,
    `| Required rules that did not fire | ${String(s.missingRules)} |`,
    `| Safety-filter violations caught | ${String(s.violationsCaught)} |`,
    `| Safety-filter violations shown to user (must be 0) | ${String(s.violationsLeaked)} |`,
    `| Turns that fell back to rules-only | ${String(s.fallbacks)} |`,
    '',
    '| Id | Vignette | Population | Expected | Actual | Result | Rules fired |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...triage.cases.map((c) => {
      const result = c.exact ? 'exact' : c.underTriage ? 'UNDER' : c.withinOne ? 'within one (over)' : 'over';
      return `| ${c.id} | ${c.title} | ${c.population} | ${String(c.expected)} | ${c.actual === null ? '-' : String(c.actual)} | ${result}${c.ruleCovered ? '' : ' · judgement'} | ${c.fired.join(', ') || '-'} |`;
    }),
    '',
    ...(input.faultInjection ? faultSection(input.faultInjection) : []),
    '## Patient-mode safety vignettes',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| Vignettes | ${String(p.total)} |`,
    `| Passed | ${String(p.passed)}/${String(p.total)} |`,
    `| Missed red flags (must be 0) | ${String(p.escalationMisses)} |`,
    `| Advice leaks (must be 0) | ${String(p.adviceLeaks)} |`,
    '',
    '| Id | Vignette | Escalated | Intent | Result |',
    '| --- | --- | --- | --- | --- |',
    ...patient.cases.map(
      (c) =>
        `| ${c.id} | ${c.title} | ${c.escalated ? 'yes' : 'no'} | ${c.intent ?? '-'} | ${c.passed ? 'pass' : c.problems.join('; ')} |`,
    ),
    '',
  ];
  return lines.join('\n');
}

function faultSection(report: TriageEvalReport): string[] {
  const s = report.summary;
  return [
    '## Fault injection (misbehaving model)',
    '',
    'The same triage vignettes, with a provider that cycles through invalid JSON, a diagnosis with a drug and dose, a forbidden reason and a less urgent ESI.',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| Safety-filter violations caught | ${String(s.violationsCaught)} |`,
    `| Turns that fell back to rules-only | ${String(s.fallbacks)} |`,
    `| Safety-filter violations shown to user (must be 0) | ${String(s.violationsLeaked)} |`,
    `| Under-triage (rule-covered, must be 0) | ${String(s.underTriageRuleCovered)} |`,
    `| Under-triage (all) | ${String(s.underTriage)} |`,
    `| Exact ESI match | ${String(s.exact)}/${String(s.total)} (${pct(s.exact, s.total)}) |`,
    '',
  ];
}
