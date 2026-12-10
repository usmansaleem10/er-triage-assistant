# @usmansaleem10/triage-core

Pure TypeScript engine for AI-assisted emergency triage decision support. No React, no I/O: runs in the browser and in Node.

- Zod case schema and slot plan (which question to ask next)
- Deterministic rule engine with ids and human-readable reasons, including paediatric vital-sign bands
- ESI resolution in which a model may raise acuity but never lower it below the rules
- Output safety filter (diagnosis, medication, treatment, result interpretation), de-identification, public self-report guard, red-flag detection
- Pluggable modes (`ModeDefinition`, `createModeRegistry`) with the built-in triage, voice triage and patient modes
- `ModelProvider` interface, a deterministic mock provider and a fault-injecting provider
- Evaluation runner (`runTriageEval`, `runPatientEval`, `formatEvalReport`)

```ts
import { createMockProvider, emptyCase, runTriageTurn, TRIAGE_MODE } from '@usmansaleem10/triage-core';

const result = await runTriageTurn(
  {
    mode: TRIAGE_MODE,
    case: emptyCase(),
    pendingSlot: 'chiefComplaint',
    text: '70 y/o, short of breath, sats 87%',
  },
  createMockProvider(),
);
result.resolution; // { level: 2, immediate: true, reasons: [{ source: 'rule', text: 'SpO₂ 87% → high-risk vital sign', ... }] }
result.message; // "Captured from the description: ... Is the patient breathing normally?"
```

Not a medical device. See the [project README](https://github.com/usmansaleem10/er-triage-assistant#readme) for the safety design and limitations.
