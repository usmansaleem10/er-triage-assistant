import type { CSSProperties } from 'react';

/** Every themeable value. Each maps to a CSS custom property `--rtc-<token>`. */
export const THEME_TOKENS = [
  'color-background',
  'color-foreground',
  'color-surface',
  'color-surface-foreground',
  'color-muted',
  'color-muted-foreground',
  'color-border',
  'color-input',
  'color-ring',
  'color-primary',
  'color-primary-foreground',
  'color-accent',
  'color-accent-foreground',
  'color-danger',
  'color-danger-foreground',
  'color-warning',
  'color-warning-foreground',
  'color-success',
  'color-success-foreground',
  'color-user-bubble',
  'color-user-bubble-foreground',
  'color-esi-1',
  'color-esi-2',
  'color-esi-3',
  'color-esi-4',
  'color-esi-5',
  'color-esi-1-foreground',
  'color-esi-2-foreground',
  'color-esi-3-foreground',
  'color-esi-4-foreground',
  'color-esi-5-foreground',
  'radius',
  'font-sans',
  'font-mono',
  'shadow-sm',
  'shadow-md',
  'shadow-lg',
  'density',
] as const;

export type ThemeToken = (typeof THEME_TOKENS)[number];
export type ThemeTokens = Partial<Record<ThemeToken, string>>;
export type ColorScheme = 'light' | 'dark' | 'system';
export type Density = 'compact' | 'comfortable' | 'spacious';

export interface TriageTheme {
  /** Token overrides, applied as inline custom properties on the root. */
  readonly tokens?: ThemeTokens;
  /** Separate overrides used only when the resolved scheme is dark. */
  readonly darkTokens?: ThemeTokens;
  readonly colorScheme?: ColorScheme;
  readonly density?: Density;
}

export const lightTheme: TriageTheme = { colorScheme: 'light' };
export const darkTheme: TriageTheme = { colorScheme: 'dark' };

/** Converts token overrides into inline CSS custom properties. Unknown keys are ignored. */
export function themeToStyle(tokens: ThemeTokens | undefined): CSSProperties {
  const style: Record<string, string> = {};
  if (!tokens) return style;
  for (const token of THEME_TOKENS) {
    const value = tokens[token];
    if (value !== undefined) style[`--rtc-${token}`] = value;
  }
  return style;
}

/** Merges themes left to right; tokens are merged key by key. */
export function mergeThemes(...themes: readonly (TriageTheme | undefined)[]): TriageTheme {
  return themes.reduce<TriageTheme>(
    (acc, t) => ({
      ...acc,
      ...t,
      tokens: { ...acc.tokens, ...t?.tokens },
      darkTokens: { ...acc.darkTokens, ...t?.darkTokens },
    }),
    {},
  );
}
