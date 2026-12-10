import type { SlotId, TriageCase } from './case';
import { isResolved } from './case';
import type { SlotDefinition } from './slots';
import { TRIAGE_SLOTS } from './slots';

export interface PlanState {
  /** The next slot to ask about, or null when nothing is left. */
  readonly next: SlotDefinition | null;
  readonly filled: readonly SlotId[];
  readonly unavailable: readonly SlotId[];
  readonly missing: readonly SlotId[];
  /** True when every applicable, non-optional slot is answered or marked not available. */
  readonly complete: boolean;
  readonly progress: { readonly done: number; readonly total: number };
}

export function applicableSlots(
  c: TriageCase,
  slots: readonly SlotDefinition[] = TRIAGE_SLOTS,
): SlotDefinition[] {
  return slots.filter((s) => s.applies?.(c) ?? true);
}

/** Slot-filling state machine: which slots are filled, which are missing, and what to ask next. */
export function planState(c: TriageCase, slots: readonly SlotDefinition[] = TRIAGE_SLOTS): PlanState {
  const applicable = applicableSlots(c, slots);
  const filled = applicable.filter((s) => c[s.id] !== undefined).map((s) => s.id);
  const unavailable = applicable
    .filter((s) => c[s.id] === undefined && c.unavailable.includes(s.id))
    .map((s) => s.id);
  const missingDefs = applicable.filter((s) => !isResolved(c, s.id));
  const required = applicable.filter((s) => s.optional !== true);
  const requiredDone = required.filter((s) => isResolved(c, s.id)).length;
  return {
    next: missingDefs[0] ?? null,
    filled,
    unavailable,
    missing: missingDefs.map((s) => s.id),
    complete: requiredDone === required.length,
    progress: { done: applicable.length - missingDefs.length, total: applicable.length },
  };
}
