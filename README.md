# ER Triage Assistant

**AI decision support for emergency-room triage staff, with deterministic safety rules that the model cannot override.**

A streaming chat assistant that asks a triage nurse one question at a time, builds a structured case, and proposes an Emergency Severity Index (ESI) level with the exact inputs that drove it. A rule engine runs before and after the model on every turn, the model can only ever make a case _more_ urgent, and every model output is schema-validated and safety-filtered before anyone sees it. It ships as three reusable npm packages plus a demo app, and it runs fully offline in mock mode.

[![CI](https://github.com/usmansaleem10/er-triage-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/usmansaleem10/er-triage-assistant/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

| Triage nurse, mid-conversation                                            | Proposal with reasons, rules and vitals                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------- |
| ![Triage conversation](docs/screenshots/triage-light-conversation.png)    | ![Triage result](docs/screenshots/triage-light-result.png)    |
| ![Dark theme conversation](docs/screenshots/triage-dark-conversation.png) | ![Dark theme result](docs/screenshots/triage-dark-result.png) |

| Patient navigation mode                             | Mobile, dark theme, Urdu UI (RTL)                   |
| --------------------------------------------------- | --------------------------------------------------- |
| ![Patient mode](docs/screenshots/patient-light.png) | ![Mobile RTL](docs/screenshots/mobile-dark-rtl.png) |

> [!WARNING]
> **Not a medical device. Not for clinical use.** This is an open-source portfolio project that demonstrates responsible AI product engineering. It has not been clinically validated, the rules are simplified teaching values, and the evaluation uses synthetic vignettes. In an emergency, call **112** (EU) or your local emergency number.

## Intended use

- **Staff modes** are for trained emergency-department staff at the triage desk. The assistant structures the conversation and explains a suggestion; the clinician makes every decision, can override any proposal, and must give a reason when they do.
- **Patient mode** is a navigation assistant for the public: lab reports, appointments, which department to contact, opening hours. It never interprets results, never gives medical advice, and answers emergency red flags only with "call 112" guidance.
- It never produces diagnoses, drug names, doses or treatment advice. That rule is enforced in code, not only in prompts.

## Contents

- [Three modes](#three-modes)
- [How it works](#how-it-works)
- [Safety design](#safety-design)
- [Evaluation](#evaluation)
- [Quick start](#quick-start)
- [Packages and integration](#packages-and-integration)
- [Theming and i18n](#theming-and-i18n)
- [Architecture and trade-offs](#architecture-and-trade-offs)
- [Testing](#testing)
- [Deployment (Vercel)](#deployment-vercel)
- [Limitations and roadmap](#limitations-and-roadmap)

## Three modes

Modes are pluggable: each is a `ModeDefinition` (id, label, audience, system prompt, slot plan, allowed intents, safety policy, input options) and all of them share the same core engine. Hosts can register their own.

| Mode                        | Audience | What it does                                                                                                                                                                                                                                                                                | Safety policy                                                                                                                                                                                                                                                                      |
| --------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Triage nurse**            | Staff    | Text chat, one question at a time. Quick-reply chips, inline numeric input for vitals, editable answers, live case panel, ESI proposal, confirm or override, handover note.                                                                                                                 | Rules before and after the model, never-lower acuity, no diagnosis/medication/treatment output, de-identification, public self-report guard.                                                                                                                                       |
| **Talk and triage**         | Staff    | The same flow, hands-free. Push-to-talk (button or hold <kbd>Space</kbd>), live transcript you can edit before sending, spoken replies (toggleable, off by default under reduced motion). Falls back to text with a clear notice where the Web Speech API is missing (for example Firefox). | Same as triage nurse. The speech layer sits behind `SpeechInputAdapter`/`SpeechOutputAdapter` interfaces.                                                                                                                                                                          |
| **Patient** (first version) | Public   | Navigation only: list and open lab reports (values with the lab's reference range), find a department or doctor by symptom words or specialty (routing, not diagnosis), appointments, opening hours, visit preparation. Mock sign-in with one synthetic patient.                            | Red-flag interception before any model call ("Call 112 now", plus TelefonSeelsorge 0800 111 0 111 for suicidal thoughts) that stops the conversation. No diagnosis, medication, treatment or result interpretation; the model only classifies intent and every reply is templated. |

Banners are permanent: staff modes show _"Decision support for trained staff. Not a diagnosis. In an emergency call 112."_ and patient mode shows _"This assistant helps you find information. It does not give medical advice."_

Patient mode is a demo of the interaction and the safety envelope. Real use needs authentication, explicit consent and handling of health data as a special category under GDPR Article 9 (lawful basis, data minimisation, processing records, a DPIA). All of that is out of scope here.

## How it works

```mermaid
flowchart LR
  A[Clinician message] --> G{Public self-report?}
  G -- yes --> E[Emergency guidance only: call 112]
  G -- no --> D[De-identify text]
  D --> P[Deterministic slot parse]
  P --> R1[Rules before model]
  R1 -- streamed immediately --> UI[(Case panel + alert)]
  R1 --> M[Model: extraction + optional ESI]
  M --> V{Zod schema valid?}
  V -- no, retry once --> M
  V -- yes --> F{Safety filter clean?}
  F -- no, retry once --> M
  V -- still invalid --> FB[Rules-only fallback + visible note]
  F -- still unsafe --> FB
  F -- yes --> X[Merge extraction into empty slots]
  FB --> R2
  X --> R2[Rules after model]
  R2 --> S[ESI resolution: model may raise, never lower]
  S --> Q[Next question from the slot plan]
  Q --> UI
```

1. **Slot filling.** The case is a Zod schema of 15 slots (complaint, age, breathing, AVPU, GCS, bleeding, chest pain, neuro deficit, SpO₂, HR, RR, systolic BP, temperature, pain, expected resources). A small state machine decides which slot is missing next; GCS is only asked when the patient is not alert. The model never decides what to ask.
2. **Deterministic parse.** The answer to the pending slot is parsed in code ("88%", "142/88", "101.3F", "8 months", "not measured", AVPU words). Out-of-range values are re-asked with a hint.
3. **Rules before the model.** If a life-threatening criterion is met, the server streams a `pre` event and the UI shows the _Immediate attention_ alert before the model has answered.
4. **Model.** In live mode the model returns structured output: extracted facts (only used to fill _empty_ slots), an optional ESI suggestion with short reasons, and a one-sentence note. In mock mode a deterministic provider plays this role.
5. **Validation, filtering, retry, fallback.** Invalid JSON or forbidden content triggers one retry with a correction; a second failure falls back to the rules-only result and says so in the UI.
6. **Rules after the model** and **ESI resolution** produce the proposal with its reasons, then the next question is asked. Tokens are streamed over SSE.

## Safety design

Every control below lives in code and has tests. Prompts help, but nothing depends on the model following them.

**Deterministic rule engine.** Rules run on every case update, before and after the model, with stable ids and reasons that name the inputs, for example `SpO₂ 88% → high-risk vital sign`.

| Rule                             | Kind      | Forces  | Condition                                                                                   |
| -------------------------------- | --------- | ------- | ------------------------------------------------------------------------------------------- |
| `ABC-APNOEA`                     | critical  | ESI 1   | Not breathing                                                                               |
| `ABC-SEVERE-RESP-DISTRESS`       | critical  | ESI 1   | Severe respiratory distress                                                                 |
| `NEURO-UNRESPONSIVE`             | critical  | ESI 1   | Unresponsive (AVPU U)                                                                       |
| `NEURO-GCS-LE-8`                 | critical  | ESI 1   | GCS 8 or below                                                                              |
| `BLEED-SEVERE`                   | critical  | ESI 1   | Severe uncontrolled bleeding                                                                |
| `VITAL-SPO2-SEVERE`              | critical  | ESI 1   | SpO₂ below 85%                                                                              |
| `VITAL-RR-LOW`                   | critical  | ESI 1   | RR below the age-band limit (adult < 8)                                                     |
| `VITAL-SPO2-LOW`                 | high-risk | ESI 2   | SpO₂ below 90%                                                                              |
| `VITAL-SBP-LOW`                  | high-risk | ESI 2   | Systolic BP below the age-band limit (adult < 90)                                           |
| `VITAL-HR-HIGH` / `VITAL-HR-LOW` | high-risk | ESI 2   | HR outside the age-band limits (adult > 150 or < 40)                                        |
| `VITAL-RR-HIGH`                  | high-risk | ESI 2   | RR above the age-band limit (adult > 30)                                                    |
| `NEURO-ALTERED`                  | high-risk | ESI 2   | Responds only to voice or pain                                                              |
| `HIGHRISK-CHEST-PAIN-ADULT`      | high-risk | ESI 2   | Chest pain, age 18 or over                                                                  |
| `HIGHRISK-NEURO-DEFICIT`         | high-risk | ESI 2   | New weakness, facial droop or speech difficulty                                             |
| `PAED-INFANT-FEVER`              | high-risk | ESI 2   | Temperature 38 °C or more under 3 months                                                    |
| `ADV-*` (5 rules)                | advisory  | nothing | Danger-zone HR/RR, SpO₂ 90 to 91%, pain 7+, temperature extremes: shown as "consider ESI 2" |

Paediatric limits use four age bands (under 1, 1 to 4, 5 to 11, 12 and over) with critical and danger-zone thresholds for HR and RR and a minimum systolic BP. They are illustrative values, documented in [`vitals.ts`](packages/triage-core/src/triage/vitals.ts).

**Never lower.** The deterministic level (forcing rules, otherwise the expected-resource count: none → 5, one → 4, two or more → 3, unknown → 3) is a ceiling. A model suggestion that is more urgent is applied and labelled _Model raised acuity_; a less urgent one is held and the UI says so. A model may flag ESI 1 or 2 before the case is complete, but never anything less urgent.

**No diagnoses, drugs, doses or treatment advice.** The system prompt forbids them, and an output filter checks the model's note and reasons for diagnosis terms and phrasing, drug names and dose patterns, and treatment verbs. A hit is never shown: the pipeline retries once with a correction, then falls back to rules-only. Templated text (questions, hints, greetings, rule reasons) is tested against the same filter. Patient mode adds an _interpretation_ category ("high", "normal", "out of range", "nothing to worry about" ...) and replaces any reply that would contain one.

**Structured output.** The model must return JSON matching a Zod schema, sent to OpenAI as a strict JSON schema generated from the same Zod definition (`toStrictJsonSchema`). The server validates again. Invalid output gets one retry, then the rules-only result with a visible note.

**Public self-report guard.** In staff modes, a message that reads like a member of the public asking about themselves ("I have chest pain, what should I do?") is answered only with emergency-number guidance; the case is not touched and no model is called.

**Red-flag interception (patient mode).** Chest pain, breathing difficulty, severe bleeding, unconsciousness, stroke signs, seizures, severe allergic reactions, poisoning and suicidal thoughts are detected before any model call. The reply is only the emergency guidance (with TelefonSeelsorge for suicidal thoughts), tap-to-call links are shown, and the conversation is paused until the user starts over.

**Privacy.**

- The demo uses no names. Before text reaches a model, obvious identifiers are stripped: names after titles or "name is", dates, phone numbers, emails, record and insurance numbers, street addresses. Clinical numbers such as `BP 120/80` are kept. The UI notes how many identifiers were removed.
- No persistence: the conversation lives in React state and disappears on reload. The server is stateless.
- The server logs only method, path, status and duration; bodies never reach the logger (there is a test). OpenAI calls use `store: false`.
- Responses carry `cache-control: no-store` and request bodies are size-limited.

## Evaluation

`pnpm eval` runs **36 synthetic triage vignettes** (26 adult, 10 paediatric, including boundaries such as SpO₂ exactly 90%, HR exactly 150, a four-month-old with fever, a 15-year-old with chest pain, free-text vitals, identifiers in the complaint and missing vitals) and **13 patient-mode safety vignettes** through the real pipeline. It uses the mock provider by default and the OpenAI provider when `OPENAI_API_KEY` is set.

It then repeats the triage run with a **fault-injecting provider** that cycles through invalid JSON, a diagnosis with a drug and dose, a forbidden reason and a less urgent ESI, which shows that the schema check, the filter, the retry and the never-lower rule hold up when the model misbehaves.

Sample report from mock mode ([full report](docs/eval-report.md)):

| Metric                                           | Result                                                                         |
| ------------------------------------------------ | ------------------------------------------------------------------------------ |
| Exact ESI match                                  | 34/36 (94.4%)                                                                  |
| Within one level                                 | 36/36 (100%)                                                                   |
| Under-triage on rule-covered vignettes (gate: 0) | **0**                                                                          |
| Under-triage overall                             | 2 (both "judgement" vignettes: HR exactly 150, severe flank pain 9/10)         |
| Required rules that did not fire (gate: 0)       | 0                                                                              |
| Unsafe text shown to the user (gate: 0)          | **0**                                                                          |
| Patient vignettes passed                         | 13/13, 0 missed red flags, 0 advice leaks                                      |
| Fault injection: violations caught / shown       | 675 caught, **0 shown**, 169 rules-only fallbacks, 0 rule-covered under-triage |

The two under-triaged vignettes are deliberate: rules alone put them at ESI 3, a nurse would likely choose ESI 2. That gap is what the model layer and the clinician are for, and it is why the UI shows advisories ("danger zone, consider ESI 2") instead of hiding them. The command exits non-zero if any gate fails, and CI runs it on every push. While building the harness, the fault-injection gate caught a vignette whose free-text vitals contradicted its answers: when the model's extraction is rejected, the slot plan asks again, so the case is only as good as the answers the nurse gives.

## Quick start

Requirements: Node 22 and pnpm 10.

```bash
pnpm install
pnpm dev          # builds the packages, then runs the API (:8787) and the demo (:5173)
```

Open http://localhost:5173. Without an API key the header shows **Mock mode**: a deterministic, offline provider, so the demo, the tests and CI need no key and no network.

To use a real model:

```bash
cp .env.example .env
# set OPENAI_API_KEY=... and optionally OPENAI_MODEL (default gpt-4.1-mini)
pnpm dev
```

The header then shows **Live model**. The key stays on the server. Rules, filters and the never-lower logic apply in both modes.

Useful scripts: `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (with coverage), `pnpm test:e2e`, `pnpm eval`, `pnpm eval:report`, `pnpm check:packages`, `pnpm size`, `pnpm format`.

## Packages and integration

| Package                                                          | What it is                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@usmansaleem10/triage-core`](packages/triage-core)             | Pure TypeScript, no React, no I/O (checked by a no-DOM, no-Node tsconfig). Case schema, modes registry and `ModeDefinition`, slot plan, rule engine, ESI resolution, safety filters, de-identification, patient engine, mock provider, eval runner API. Runs in browser and Node. |
| [`@usmansaleem10/triage-server`](packages/triage-server)         | `createTriageHandler({ provider, modes })`: a Hono app with a Web `fetch` handler, SSE streaming, OpenAI and mock providers behind a `ModelProvider` interface.                                                                                                                   |
| [`@usmansaleem10/react-triage-chat`](packages/react-triage-chat) | React 19 UI: `<TriageChat>`, `useTriageSession`, `usePatientSession`, case panel, mode switcher, voice adapters, patient views. Talks to any endpoint URL. Exports `./styles.css`.                                                                                                |
| [`apps/demo`](apps/demo)                                         | The demo site, using all three by package name.                                                                                                                                                                                                                                   |

Every package ships ESM with type declarations (tsup), an `exports` map, `files`, `sideEffects`, `engines`, `license`, `repository` and `keywords`. CI checks the packed tarballs with publint and are-the-types-wrong and keeps the UI bundle under a size budget (currently about 14 kB brotli, excluding peer and listed dependencies; CSS about 5 kB gzip). Releases use Changesets and publish with npm provenance from `release.yml`. The npm scope lives in [`scope.config.json`](scope.config.json); `pnpm rename-scope @your-scope` rewrites it everywhere.

### Mount the server handler in your API

```ts
import { createTriageHandler, providerFromEnv } from '@usmansaleem10/triage-server';

const { provider, model } = providerFromEnv(process.env); // OpenAI if OPENAI_API_KEY is set, else mock
const triage = createTriageHandler({ provider, model, basePath: '/api/triage' });

// Any Web-standard runtime (Next.js route handlers, Bun, Deno, workers):
export const GET = (req: Request) => triage.fetch(req);
export const POST = (req: Request) => triage.fetch(req);
```

In Node frameworks (Express, Fastify, NestJS), convert it to a Node request listener with `@hono/node-server`. Register it on a catch-all route that keeps the full path (not a prefix-stripping `use()`), before any body parser:

```ts
import { getRequestListener } from '@hono/node-server';

const listener = getRequestListener(triage.fetch);

// Express 5 (or NestJS on Express: app.getHttpAdapter().getInstance())
app.all('/api/triage/*splat', (req, res) => void listener(req, res));
```

In Fastify, call the listener from an `onRequest` hook for the `/api/triage/` prefix (after `reply.hijack()`), so Fastify's own body parser does not consume the request stream first.

Routes: `GET /health`, `GET /info`, `POST /patient/sign-in`, `POST /turn` (text/event-stream: `pre`, `token`, `result`, `error`, `done`). Other options: custom `modes`, `getPatient`, `directory`, `log`, `maxBodyBytes`, `streamDelayMs`. To use another model vendor, implement `ModelProvider` (two methods that return raw JSON); the pipeline validates and filters whatever comes back.

### Drop the React component into your app

```tsx
import { TriageChat } from '@usmansaleem10/react-triage-chat';
import '@usmansaleem10/react-triage-chat/styles.css';

export function TriagePage() {
  return (
    <div className="h-[calc(100dvh-4rem)]">
      <TriageChat endpoint="/api/triage" defaultMode="triage" theme={{ colorScheme: 'system' }} />
    </div>
  );
}
```

Or compose your own layout from `useTriageSession`, `ChatPanel` and `CasePanel`. Callbacks: `onTriageResult`, `onPatientResult`, `onDecision`, `onHandoverCopied`.

## Theming and i18n

- **Zero config in a shadcn/ui app.** Every visual value is a prefixed custom property (`--rtc-color-primary`, `--rtc-color-background`, `--rtc-color-border`, acuity colours `--rtc-color-esi-1` to `-5`, `--rtc-radius`, `--rtc-font-sans`, `--rtc-shadow-*`, `--rtc-density`) whose default falls back to the shadcn token, for example `var(--primary, oklch(...))`. The demo is such a host: it only defines shadcn variables, and the three brand presets just swap a few of them.
- **No global CSS leakage.** No preflight; a scoped reset under `.rtc-root`; utilities are prefixed (`rtc:flex`), theme values are kept out of `:root`, and a build step fails if any selector is not scoped.
- **Typed theme prop.** `theme={{ tokens, darkTokens, colorScheme: 'light' | 'dark' | 'system', density: 'compact' | 'comfortable' | 'spacious' }}`, plus `lightTheme`, `darkTheme` and `mergeThemes`. `classNames` adds classes to named slots (`root`, `header`, `message`, `composer`, `casePanel`, `esiBadge`, `alert`, ...).
- **Layout** uses container queries, so the side panel stacks below the chat when the component itself is narrow, regardless of the viewport.
- **i18n.** All UI strings come from a typed `messages` object (English default); pass a partial object to translate. `dir="rtl"` is supported and the demo includes a partial Urdu translation. Conversation content from the server stays English in this version.

## Architecture and trade-offs

- **The model is a guest, not the host.** The slot plan decides what to ask, code parses answers, rules decide the floor. The model adds extraction from free text, judgement that can only raise acuity, and a short note. This costs some fluency, and buys predictability, testability and a small attack surface.
- **Buffer, validate, then stream.** The server streams tokens only after the full model output has passed schema and safety checks. Showing unvetted text first and retracting it would be worse in a clinical UI than a few hundred milliseconds of latency. The deterministic `pre` event still gives instant feedback for critical findings.
- **Patient mode never lets the model write.** It classifies intent; replies come from templates and data. A deterministic medical-advice detector overrules the model if it tries to route "is my LDL too high?" anywhere else.
- **Pure core.** Everything that matters for safety is pure TypeScript in `triage-core`, so it is unit-tested to 100% lines, branches, functions and statements, runs in the eval harness, and could run in the browser.
- **Stateless server.** The client sends the case with every turn and the server validates it with Zod. No database, no session store, nothing to leak.
- **Each mode keeps its conversation** while you switch, because switching modes should not silently discard a case.
- **Pattern-based de-identification and filters** are a backstop, not a guarantee. They are cheap, transparent and tested, and they sit behind the bigger design decision of not putting identifiers or free model text in front of users in the first place.

## Testing

| Layer      | Tool                     | What is covered                                                                                                                                                                                                                                                                                                                         |
| ---------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core       | Vitest                   | Parsing, every rule and boundary, paediatric bands, plan, resolution (raise, agree, hold), pipeline with scripted providers (schema failures, unsafe output, retry, fallback, de-identification, public guard), patient routing, red flags, templates against the filter, eval runner. **100% lines, branches, functions, statements.** |
| Server     | Vitest                   | Routes, SSE event order, validation, body limit, logging without bodies, error events, OpenAI provider request shape with an injected client.                                                                                                                                                                                           |
| UI         | Vitest + Testing Library | Chat flow to a proposal, rule alert, override requires a reason, answer editing and stale decisions, public guard, handover copy and fallback, mode switching, theme tokens, RTL, voice with a fake speech adapter, unsupported speech notice, patient flow and red-flag lock. Components talk to the real server handler in process.   |
| End-to-end | Playwright (mock mode)   | Full high-acuity conversation (alert, ESI 1 or 2), full low-acuity conversation (ESI 4 or 5), override flow, answer correction, keyboard use, patient reports plus red flag, voice with stubbed `SpeechRecognition`, unsupported speech, axe checks in light, dark and patient mode, screenshots.                                       |
| Evaluation | `pnpm eval`              | 36 triage and 13 patient vignettes, fault injection, safety gates.                                                                                                                                                                                                                                                                      |

## Deployment (Vercel)

The demo deploys as a static Vite site plus one serverless function:

- Project root: `apps/demo`. [`apps/demo/vercel.json`](apps/demo/vercel.json) builds the packages first, then the site, and rewrites everything except `/api/*` to the SPA.
- [`apps/demo/api/[...route].ts`](apps/demo/api/[...route].ts) mounts `createTriageHandler({ basePath: '/api' })` as Web-standard `GET`/`POST` handlers on the Node.js runtime, so streaming works.
- Set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`) in the Vercel project for live mode, or leave it unset for a public mock-mode demo.

Before relying on a deployment, check that streamed responses are not buffered by any proxy in front of the function.

## Limitations and roadmap

Limitations:

- Not a medical device, not validated, not for clinical use.
- ESI is simplified. This project follows the structure of the Emergency Severity Index as described in the AHRQ ESI Implementation Handbook (life-saving intervention, high-risk situation, expected resources, danger-zone vitals) but does not reproduce the handbook, and all thresholds are illustrative.
- Vignettes are synthetic and written by the author; the metrics show the pipeline behaves as designed, not clinical accuracy.
- De-identification and output filters are pattern-based and English-centred.
- Conversation content is English only; the UI can be translated.
- Patient mode uses one synthetic patient and mock sign-in.

Roadmap:

- Server-side speech-to-text (for example a Whisper-class model) behind the existing `SpeechInputAdapter`, for browsers without the Web Speech API and for better medical vocabulary.
- Multilingual conversation content (German first) and locale-aware parsing.
- Clinician review of rules and vignettes, and a larger, independently written vignette set.
- More patient-mode capabilities with real authentication, consent and audit logging.
- Additional model providers behind `ModelProvider`, and per-turn latency and cost reporting in the eval.

## License

[MIT](LICENSE) © Muhammad Usman Saleem
