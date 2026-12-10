import { describe, expect, it } from 'vitest';
import { looksLikePublicSelfReport, PUBLIC_EMERGENCY_GUIDANCE } from './public-guard';

describe('public self-report guard', () => {
  it.each([
    'I have chest pain, what should I do?',
    'my head hurts really bad',
    "I'm bleeding and dizzy",
    'should I go to the ER?',
    'help me please',
  ])('detects "%s"', (text) => {
    expect(looksLikePublicSelfReport(text)).toBe(true);
  });

  it.each([
    'Patient has chest pain',
    'I think he is not breathing',
    '58 y/o male, my assessment: chest pain',
    'chest pain',
    'yes',
    'I agree',
    'Hi',
  ])('ignores staff phrasing "%s"', (text) => {
    expect(looksLikePublicSelfReport(text)).toBe(false);
  });

  it('answers with the emergency number', () => {
    expect(PUBLIC_EMERGENCY_GUIDANCE).toContain('call 112');
  });
});
