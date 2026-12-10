import { describe, expect, it } from 'vitest';
import { enMessages, format, mergeMessages } from '../i18n/messages';
import { darkTheme, lightTheme, mergeThemes, themeToStyle } from './theme';

describe('theme', () => {
  it('maps tokens to --rtc-* custom properties and ignores unknown keys', () => {
    expect(themeToStyle({ 'color-primary': 'red', radius: '4px', density: '0.9' })).toEqual({
      '--rtc-color-primary': 'red',
      '--rtc-radius': '4px',
      '--rtc-density': '0.9',
    });
    expect(themeToStyle({ nope: 'x' } as never)).toEqual({});
    expect(themeToStyle(undefined)).toEqual({});
  });

  it('merges themes key by key', () => {
    const merged = mergeThemes(
      lightTheme,
      { tokens: { 'color-primary': 'a' } },
      { tokens: { radius: '0' }, darkTokens: { 'color-primary': 'b' } },
      darkTheme,
      undefined,
    );
    expect(merged).toEqual({
      colorScheme: 'dark',
      tokens: { 'color-primary': 'a', radius: '0' },
      darkTokens: { 'color-primary': 'b' },
    });
  });
});

describe('messages', () => {
  it('deep-merges partial translations over English', () => {
    const m = mergeMessages({ send: 'Senden', casePanel: { title: 'Fall' } });
    expect(m.send).toBe('Senden');
    expect(m.casePanel.title).toBe('Fall');
    expect(m.casePanel.vitals).toBe(enMessages.casePanel.vitals);
    expect(mergeMessages(undefined)).toBe(enMessages);
    expect(mergeMessages({ title: undefined } as never).title).toBe(enMessages.title);
  });

  it('formats placeholders and leaves unknown ones', () => {
    expect(format('ESI {level} of {max}', { level: 2 })).toBe('ESI 2 of {max}');
    expect(format('plain')).toBe('plain');
  });
});
