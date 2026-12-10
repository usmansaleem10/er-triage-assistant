import { describe, expect, it } from 'vitest';
import { CRISIS_LINE, emergencyGuidance, findRedFlags } from './red-flags';

describe('red flags', () => {
  it.each([
    ['I have chest pain', 'chest-pain'],
    ["I can't breathe", 'breathing'],
    ['my lips are blue', 'breathing'],
    ['the bleeding won’t stop, there is a lot of blood', 'bleeding'],
    ['my dad collapsed and is unconscious', 'unconscious'],
    ['her face is drooping and speech slurred', 'stroke'],
    ['he is having a seizure', 'seizure'],
    ['my throat is closing after peanuts', 'allergic'],
    ['I took too many pills', 'poisoning'],
    ['I have suicidal thoughts', 'suicidal'],
    ['I want to kill myself', 'suicidal'],
  ] as const)('"%s" → %s', (text, category) => {
    expect(findRedFlags(text).map((f) => f.category)).toContain(category);
  });

  it.each([
    'which doctor should I see for knee pain?',
    'show my lab reports',
    'my chest x-ray report',
    'when are visiting hours?',
  ])('does not flag "%s"', (text) => {
    expect(findRedFlags(text)).toEqual([]);
  });

  it('adds the crisis line for suicidal thoughts only', () => {
    const general = emergencyGuidance(['chest-pain']);
    expect(general.title).toBe('Call 112 now');
    expect(general.text).toContain('call 112');
    expect(general.numbers).toHaveLength(1);
    const crisis = emergencyGuidance(['suicidal']);
    expect(crisis.text).toContain(CRISIS_LINE.number);
    expect(crisis.numbers.map((n) => n.number)).toEqual(['112', '0800 111 0 111']);
  });
});
