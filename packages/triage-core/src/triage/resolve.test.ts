import { describe, expect, it } from 'vitest';
import type { TriageCase } from './case';
import { emptyCase } from './case';
import { deterministicLevel, resolveEsi } from './resolve';
import { evaluateRules } from './rules';

const base = (v: Partial<TriageCase>): TriageCase => ({ ...emptyCase(), ...v });

describe('deterministicLevel', () => {
  it('maps resources to ESI 3 to 5 when no rule fires', () => {
    expect(deterministicLevel(base({ expectedResources: 'none' }), [], true).level).toBe(5);
    expect(deterministicLevel(base({ expectedResources: 'one' }), [], true).level).toBe(4);
    const many = deterministicLevel(base({ expectedResources: 'many' }), [], true);
    expect(many.level).toBe(3);
    expect(many.reasons[0]?.text).toBe('Expected resources: two or more → ESI 3');
  });

  it('assumes two or more resources when the estimate is missing', () => {
    const r = deterministicLevel(base({}), [], true);
    expect(r.level).toBe(3);
    expect(r.reasons[0]?.text).toContain('assumed');
  });

  it('returns null while incomplete and no rule forces a level', () => {
    expect(deterministicLevel(base({}), [], false)).toEqual({ level: null, reasons: [] });
  });
});

describe('resolveEsi', () => {
  const critical = base({ spo2: 88 });
  const fired = evaluateRules(critical);

  it('forces the rule level before the case is complete', () => {
    const r = resolveEsi({ case: critical, fired, complete: false, model: null });
    expect(r).toMatchObject({ ready: true, level: 2, ruleLevel: 2, immediate: true, modelEffect: 'none' });
    expect(r.reasons[0]).toEqual({
      source: 'rule',
      ruleId: 'VITAL-SPO2-LOW',
      text: 'SpO₂ 88% → high-risk vital sign',
    });
  });

  it('lets the model raise acuity', () => {
    const r = resolveEsi({
      case: critical,
      fired,
      complete: false,
      model: { esi: 1, reasons: ['Exhausted, cannot finish sentences'] },
    });
    expect(r).toMatchObject({ level: 1, modelEffect: 'raised', ruleLevel: 2, modelLevel: 1 });
    expect(r.reasons[0]?.source).toBe('model');
  });

  it('never lets the model lower acuity below the rules', () => {
    const r = resolveEsi({
      case: critical,
      fired,
      complete: true,
      model: { esi: 4, reasons: ['Looks comfortable'] },
    });
    expect(r).toMatchObject({ level: 2, modelEffect: 'held', modelLevel: 4 });
    expect(r.reasons.at(-1)?.source).toBe('policy');
  });

  it('records agreement', () => {
    const r = resolveEsi({
      case: critical,
      fired,
      complete: true,
      model: { esi: 2, reasons: ['Low saturation'] },
    });
    expect(r).toMatchObject({ level: 2, modelEffect: 'agreed' });
  });

  it('holds a lower model level against resource-based rules too', () => {
    const c = base({ expectedResources: 'many' });
    const r = resolveEsi({ case: c, fired: [], complete: true, model: { esi: 5, reasons: [] } });
    expect(r).toMatchObject({ level: 3, modelEffect: 'held', immediate: false });
  });

  it('marks a model raise to ESI 2 as immediate when complete', () => {
    const c = base({ expectedResources: 'one' });
    const r = resolveEsi({
      case: c,
      fired: [],
      complete: true,
      model: { esi: 2, reasons: ['Sudden, severe headache described'] },
    });
    expect(r).toMatchObject({ level: 2, modelEffect: 'raised', immediate: true });
    const r3 = resolveEsi({ case: c, fired: [], complete: true, model: { esi: 3, reasons: [] } });
    expect(r3).toMatchObject({ level: 3, modelEffect: 'raised', immediate: false });
  });

  it('accepts an early model ESI 1-2 before the case is complete', () => {
    const r = resolveEsi({
      case: base({}),
      fired: [],
      complete: false,
      model: { esi: 2, reasons: ['Risk of self-harm described'] },
    });
    expect(r).toMatchObject({
      ready: true,
      level: 2,
      ruleLevel: null,
      immediate: true,
      modelEffect: 'raised',
    });
  });

  it('is not ready while incomplete, ignoring a non-urgent model level', () => {
    const r = resolveEsi({ case: base({}), fired: [], complete: false, model: { esi: 4, reasons: [] } });
    expect(r).toMatchObject({ ready: false, level: null, modelLevel: 4, modelEffect: 'none' });
    expect(resolveEsi({ case: base({}), fired: [], complete: false, model: null }).modelLevel).toBeNull();
  });
});
