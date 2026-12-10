import { describe, expect, it } from 'vitest';
import { checkOutput } from '../safety/output-filter';
import { createModeRegistry, DEFAULT_MODES, PATIENT_MODE, TRIAGE_MODE, VOICE_TRIAGE_MODE } from './registry';
import { summarizeMode } from './types';

describe('mode registry', () => {
  it('has three built-in modes with distinct audiences and policies', () => {
    const registry = createModeRegistry();
    expect(registry.modes.map((m) => m.id)).toEqual(['triage', 'voice-triage', 'patient']);
    expect(registry.require('patient').audience).toBe('public');
    expect(VOICE_TRIAGE_MODE.input.voice).toBe(true);
    expect(VOICE_TRIAGE_MODE.slotPlan).toBe(TRIAGE_MODE.slotPlan);
    expect(PATIENT_MODE.safetyPolicy.forbiddenOutput).toContain('interpretation');
    expect(TRIAGE_MODE.safetyPolicy.forbiddenOutput).not.toContain('interpretation');
    expect(TRIAGE_MODE.banner.text).toBe(
      'Decision support for trained staff. Not a diagnosis. In an emergency call 112.',
    );
    expect(PATIENT_MODE.banner.text).toBe(
      'This assistant helps you find information. It does not give medical advice.',
    );
  });

  it('greetings pass their own safety policy', () => {
    for (const mode of DEFAULT_MODES)
      expect(checkOutput(mode.greeting, mode.safetyPolicy.forbiddenOutput).ok).toBe(true);
  });

  it('supports custom modes and validates them', () => {
    const custom = { ...TRIAGE_MODE, id: 'paeds-triage', label: 'Paediatric triage' };
    const registry = createModeRegistry([...DEFAULT_MODES, custom]);
    expect(registry.get('paeds-triage')?.label).toBe('Paediatric triage');
    expect(registry.get('nope')).toBeUndefined();
    expect(() => registry.require('nope')).toThrow('Unknown mode: nope');
    expect(() => createModeRegistry([TRIAGE_MODE, TRIAGE_MODE])).toThrow('Duplicate mode id');
    expect(() => createModeRegistry([{ ...TRIAGE_MODE, slotPlan: null }])).toThrow('no slot plan');
  });

  it('summarises a mode without its prompt or plan', () => {
    const s = summarizeMode(TRIAGE_MODE);
    expect(s).not.toHaveProperty('systemPrompt');
    expect(s).not.toHaveProperty('slotPlan');
    expect(s.label).toBe('Triage nurse');
  });
});
