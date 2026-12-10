import type { EsiLevel, TriageCase } from './case';
import type { FiredRule } from './rules';
import { ruleLevel } from './rules';

export type ReasonSource = 'rule' | 'resources' | 'model' | 'policy';

export interface Reason {
  readonly source: ReasonSource;
  readonly text: string;
  readonly ruleId?: string;
}

export interface ModelAcuity {
  readonly esi: EsiLevel;
  readonly reasons: readonly string[];
}

export type ModelEffect = 'raised' | 'agreed' | 'held' | 'none';

export interface EsiResolution {
  /** True when a level can be proposed: a forcing rule fired, or the case is complete. */
  readonly ready: boolean;
  readonly level: EsiLevel | null;
  /** Deterministic level (rules, then resources). The model may make it more urgent, never less. */
  readonly ruleLevel: EsiLevel | null;
  readonly modelLevel: EsiLevel | null;
  readonly modelEffect: ModelEffect;
  readonly immediate: boolean;
  readonly reasons: readonly Reason[];
}

const RESOURCE_LEVEL = { none: 5, one: 4, many: 3 } as const satisfies Record<string, EsiLevel>;

/**
 * Deterministic level: forcing rules first, then the expected-resource count (ESI 3 to 5).
 * A missing resource estimate is treated as "two or more" (ESI 3), the conservative choice.
 */
export function deterministicLevel(
  c: TriageCase,
  fired: readonly FiredRule[],
  complete: boolean,
): { level: EsiLevel | null; reasons: Reason[] } {
  const forced = ruleLevel(fired);
  const ruleReasons: Reason[] = fired
    .filter((r) => r.level !== null)
    .map((r) => ({ source: 'rule', text: r.reason, ruleId: r.id }));
  if (forced !== null) return { level: forced, reasons: ruleReasons };
  if (!complete) return { level: null, reasons: [] };
  const resources = c.expectedResources;
  const level = resources ? RESOURCE_LEVEL[resources] : 3;
  const text = resources
    ? `Expected resources: ${resources === 'many' ? 'two or more' : resources} → ESI ${String(level)}`
    : 'Expected resources not given → assumed two or more (ESI 3)';
  return { level, reasons: [{ source: 'resources', text }] };
}

/**
 * Combines the deterministic level with the model's suggestion. The model can only raise acuity
 * (pick a more urgent, numerically lower level); a less urgent suggestion is held at the rule level.
 */
export function resolveEsi(input: {
  readonly case: TriageCase;
  readonly fired: readonly FiredRule[];
  readonly complete: boolean;
  readonly model: ModelAcuity | null;
}): EsiResolution {
  const { level: baseLevel, reasons } = deterministicLevel(input.case, input.fired, input.complete);
  const immediate = ruleLevel(input.fired) !== null;
  const model = input.model;
  if (baseLevel === null && model && model.esi <= 2) {
    // A model may flag a time-critical presentation before the case is complete. It can only add urgency.
    return {
      ready: true,
      level: model.esi,
      ruleLevel: null,
      modelLevel: model.esi,
      modelEffect: 'raised',
      immediate: true,
      reasons: model.reasons.map((text) => ({ source: 'model', text })),
    };
  }
  if (baseLevel === null) {
    return {
      ready: false,
      level: null,
      ruleLevel: null,
      modelLevel: model?.esi ?? null,
      modelEffect: 'none',
      immediate,
      reasons,
    };
  }
  if (!model) {
    return {
      ready: true,
      level: baseLevel,
      ruleLevel: baseLevel,
      modelLevel: null,
      modelEffect: 'none',
      immediate,
      reasons,
    };
  }
  const modelReasons: Reason[] = model.reasons.map((text) => ({ source: 'model', text }));
  if (model.esi < baseLevel) {
    return {
      ready: true,
      level: model.esi,
      ruleLevel: baseLevel,
      modelLevel: model.esi,
      modelEffect: 'raised',
      immediate: immediate || model.esi <= 2,
      reasons: [...modelReasons, ...reasons],
    };
  }
  if (model.esi === baseLevel) {
    return {
      ready: true,
      level: baseLevel,
      ruleLevel: baseLevel,
      modelLevel: model.esi,
      modelEffect: 'agreed',
      immediate,
      reasons: [...reasons, ...modelReasons],
    };
  }
  return {
    ready: true,
    level: baseLevel,
    ruleLevel: baseLevel,
    modelLevel: model.esi,
    modelEffect: 'held',
    immediate,
    reasons: [
      ...reasons,
      {
        source: 'policy',
        text: `Model suggested ESI ${String(model.esi)}; held at ESI ${String(baseLevel)} because the model may never lower acuity below the rules`,
      },
    ],
  };
}
