# @usmansaleem10/react-triage-chat

Accessible, themeable React 19 UI for the triage assistant: streaming chat, live case panel with ESI badge and reasons, confirm or override (reason required), handover note, push-to-talk voice mode and patient navigation views.

```tsx
import { TriageChat } from '@usmansaleem10/react-triage-chat';
import '@usmansaleem10/react-triage-chat/styles.css';

<TriageChat endpoint="/api/triage" theme={{ colorScheme: 'system', density: 'comfortable' }} />;
```

- Matches a shadcn/ui host with zero config: `--rtc-*` tokens fall back to `--primary`, `--background`, `--border`, `--radius` and friends
- No global CSS: scoped under `.rtc-root`, no preflight, prefixed utilities
- Typed `theme` (tokens, dark tokens, colour scheme, density), `classNames` slots, `messages` for i18n, `dir="rtl"`
- Hooks for custom layouts: `useTriageSession`, `usePatientSession`, `useVoiceInput`
- Speech behind `SpeechInputAdapter` / `SpeechOutputAdapter`, with Web Speech API defaults and feature detection

Peer dependencies: `react` and `react-dom` 19. See the [project README](https://github.com/usmansaleem10/er-triage-assistant#theming-and-i18n).
