import type { Density } from '@usmansaleem10/react-triage-chat';
import { TriageChat } from '@usmansaleem10/react-triage-chat';
import { Languages, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BrandId } from './themes';
import { BRANDS } from './themes';
import { urMessages } from './ur';

function initial<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const value = new URLSearchParams(window.location.search).get(key);
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export function App() {
  const [brand, setBrand] = useState<BrandId>(() =>
    initial(
      'brand',
      BRANDS.map((b) => b.id),
      'clinical',
    ),
  );
  const [scheme, setScheme] = useState<'light' | 'dark'>(() =>
    initial(
      'theme',
      ['light', 'dark'] as const,
      window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
    ),
  );
  const [density, setDensity] = useState<Density>(() =>
    initial('density', ['compact', 'comfortable', 'spacious'] as const, 'comfortable'),
  );
  const [lang, setLang] = useState<'en' | 'ur'>(() => initial('lang', ['en', 'ur'] as const, 'en'));
  const mode = new URLSearchParams(window.location.search).get('mode') ?? 'triage';

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('dark', scheme === 'dark');
    html.dataset.brand = brand;
    html.style.colorScheme = scheme;
  }, [brand, scheme]);

  const control =
    'inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-2 text-xs">
        <span className="font-semibold tracking-tight">ER Triage Assistant</span>
        <span className="text-muted-foreground">
          Open-source demo · synthetic data · mock provider unless an API key is set
        </span>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-muted-foreground">
            Brand
            <select
              aria-label="Brand preset"
              className={control}
              value={brand}
              onChange={(e) => {
                setBrand(e.target.value as BrandId);
              }}
            >
              {BRANDS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-muted-foreground">
            Density
            <select
              aria-label="Density"
              className={control}
              value={density}
              onChange={(e) => {
                setDensity(e.target.value as Density);
              }}
            >
              <option value="compact">Compact</option>
              <option value="comfortable">Comfortable</option>
              <option value="spacious">Spacious</option>
            </select>
          </label>
          <button
            type="button"
            className={control}
            aria-pressed={scheme === 'dark'}
            aria-label={scheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={() => {
              setScheme(scheme === 'dark' ? 'light' : 'dark');
            }}
          >
            {scheme === 'dark' ? (
              <Sun className="size-3.5" aria-hidden />
            ) : (
              <Moon className="size-3.5" aria-hidden />
            )}
            {scheme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <button
            type="button"
            className={control}
            aria-label={
              lang === 'en' ? 'Show interface in Urdu (right to left)' : 'Show interface in English'
            }
            onClick={() => {
              setLang(lang === 'en' ? 'ur' : 'en');
            }}
          >
            <Languages className="size-3.5" aria-hidden />
            {lang === 'en' ? 'اردو' : 'English'}
          </button>
        </div>
      </div>
      <main className="min-h-0 flex-1">
        <TriageChat
          endpoint="/api"
          defaultMode={mode}
          theme={{ colorScheme: scheme, density }}
          dir={lang === 'ur' ? 'rtl' : 'ltr'}
          lang={lang === 'ur' ? 'ur-PK' : 'en-GB'}
          {...(lang === 'ur' ? { messages: urMessages } : {})}
        />
      </main>
    </div>
  );
}
