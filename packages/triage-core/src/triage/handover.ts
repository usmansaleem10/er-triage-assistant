import type { TriageCase } from './case';
import type { ClinicianDecision } from './decision';
import { formatSlotValue } from './format';
import type { EsiResolution } from './resolve';
import type { FiredRule } from './rules';
import { TRIAGE_SLOTS } from './slots';

/**
 * Plain-text handover note for the receiving team. Contains no identifiers: the case
 * never holds names or dates of birth.
 */
export function buildHandoverNote(input: {
  readonly case: TriageCase;
  readonly fired: readonly FiredRule[];
  readonly resolution: EsiResolution;
  readonly decision: ClinicianDecision | null;
  readonly now?: Date;
}): string {
  const { case: c, fired, resolution, decision } = input;
  const lines: string[] = ['TRIAGE HANDOVER (decision support, not a diagnosis)'];
  if (input.now) lines.push(`Time: ${input.now.toISOString().slice(0, 16).replace('T', ' ')} UTC`);
  lines.push('');
  for (const slot of TRIAGE_SLOTS) {
    const value = formatSlotValue(c, slot.id);
    if (value !== undefined) lines.push(`${slot.label}: ${value}`);
    else if (c.unavailable.includes(slot.id)) lines.push(`${slot.label}: not available`);
  }
  const forcing = fired.filter((r) => r.level !== null);
  const advisories = fired.filter((r) => r.level === null);
  if (forcing.length > 0) {
    lines.push('', 'Safety rules fired:');
    for (const r of forcing) lines.push(`- [${r.id}] ${r.reason}`);
  }
  if (advisories.length > 0) {
    lines.push('', 'Advisories:');
    for (const r of advisories) lines.push(`- [${r.id}] ${r.reason}`);
  }
  lines.push('');
  if (resolution.level !== null) {
    lines.push(`Proposed ESI: ${String(resolution.level)}`);
    for (const reason of resolution.reasons) lines.push(`- ${reason.text}`);
  } else {
    lines.push('Proposed ESI: not yet available (case incomplete)');
  }
  if (decision?.kind === 'confirmed')
    lines.push(`Clinician decision: confirmed ESI ${String(decision.level)}`);
  if (decision?.kind === 'overridden')
    lines.push(
      `Clinician decision: overridden from ESI ${String(decision.previousLevel)} to ESI ${String(decision.level)}`,
      `Override reason: ${decision.reason}`,
    );
  if (!decision) lines.push('Clinician decision: pending');
  return lines.join('\n');
}
