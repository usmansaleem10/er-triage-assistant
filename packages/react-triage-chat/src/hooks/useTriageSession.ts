import type {
  CaseSnapshot,
  ClinicianDecision,
  EsiLevel,
  ModeDefinition,
  OverrideError,
  SlotId,
  TriageCase,
  TriageTurnResult,
  TurnEvent,
} from '@usmansaleem10/triage-core';
import {
  buildHandoverNote,
  emptyCase,
  openingMessage,
  snapshot,
  validateOverride,
} from '@usmansaleem10/triage-core';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TriageClient } from '../client/client';
import type { ChatMessage } from './types';
import { nextId } from './types';

export interface TriageSessionState {
  readonly messages: readonly ChatMessage[];
  readonly snapshot: CaseSnapshot;
  readonly busy: boolean;
  readonly decision: ClinicianDecision | null;
  /** True when the case changed after the clinician decided. */
  readonly decisionStale: boolean;
  readonly notes: readonly string[];
  readonly error: string | null;
  readonly lastResult: TriageTurnResult | null;
}

export interface TriageSession extends TriageSessionState {
  readonly case: TriageCase;
  readonly pendingSlot: SlotId | null;
  send: (text: string) => Promise<void>;
  /** Corrects an earlier answer. Only user messages with a slot can be edited. */
  editAnswer: (messageId: string, text: string) => Promise<void>;
  confirm: () => void;
  override: (level: EsiLevel, reason: string) => OverrideError | null;
  reset: () => void;
  handoverNote: () => string;
}

function initialState(mode: ModeDefinition): TriageSessionState {
  const c = emptyCase();
  return {
    messages: [{ id: nextId(), role: 'assistant', text: openingMessage(mode, c) }],
    snapshot: snapshot(mode, c),
    busy: false,
    decision: null,
    decisionStale: false,
    notes: [],
    error: null,
    lastResult: null,
  };
}

export interface UseTriageSessionOptions {
  readonly client: TriageClient;
  readonly mode: ModeDefinition;
  readonly onResult?: (result: TriageTurnResult) => void;
  readonly onDecision?: (decision: ClinicianDecision) => void;
  readonly now?: () => Date;
}

/** State and actions for one triage conversation. Nothing is persisted: state lives in memory only. */
export function useTriageSession({
  client,
  mode,
  onResult,
  onDecision,
  now = () => new Date(),
}: UseTriageSessionOptions): TriageSession {
  const [state, setState] = useState<TriageSessionState>(() => initialState(mode));
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const runTurn = useCallback(
    async (text: string, editSlot: SlotId | null, userMessage: ChatMessage | null) => {
      const current = stateRef.current;
      if (current.busy) return;
      const assistantId = nextId();
      const controller = new AbortController();
      abortRef.current = controller;
      setState((s) => ({
        ...s,
        busy: true,
        error: null,
        messages: [
          ...s.messages,
          ...(userMessage ? [userMessage] : []),
          { id: assistantId, role: 'assistant', text: '', streaming: true },
        ],
      }));
      const patchAssistant = (patch: (m: ChatMessage) => ChatMessage) => {
        setState((s) => ({ ...s, messages: s.messages.map((m) => (m.id === assistantId ? patch(m) : m)) }));
      };
      const onEvent = (event: TurnEvent) => {
        switch (event.type) {
          case 'pre':
            setState((s) => ({ ...s, snapshot: event.data }));
            break;
          case 'token':
            patchAssistant((m) => ({ ...m, text: m.text + event.data.text }));
            break;
          case 'result': {
            const result = event.data;
            if (result.kind !== 'triage') break;
            setState((s) => {
              const changed =
                JSON.stringify(current.snapshot.case) !== JSON.stringify(result.case) ||
                current.snapshot.resolution.level !== result.resolution.level;
              const stale = s.decision !== null && changed;
              const becameImmediate = result.resolution.immediate && !current.snapshot.resolution.immediate;
              return {
                ...s,
                snapshot: {
                  case: result.case,
                  fired: result.fired,
                  resolution: result.resolution,
                  plan: result.plan,
                },
                decision: stale ? null : s.decision,
                decisionStale: stale || (s.decisionStale && !changed),
                notes: result.notes,
                lastResult: result,
                messages: s.messages.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        text: result.message,
                        streaming: false,
                        tone: result.guard ? 'emergency' : becameImmediate ? 'alert' : 'default',
                        notes: result.notes,
                      }
                    : m,
                ),
              };
            });
            onResult?.(result);
            break;
          }
          case 'error':
            patchAssistant((m) => ({ ...m, text: event.data.message, streaming: false, tone: 'error' }));
            break;
          case 'done':
            break;
        }
      };
      try {
        await client.turn(
          {
            engine: 'triage',
            mode: mode.id,
            case: current.snapshot.case,
            pendingSlot: current.snapshot.plan.next,
            editSlot,
            text,
          },
          onEvent,
          controller.signal,
        );
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : 'Network error';
        patchAssistant((m) => ({ ...m, text: m.text || message, streaming: false, tone: 'error' }));
        setState((s) => ({ ...s, error: message }));
      } finally {
        if (!controller.signal.aborted) {
          setState((s) => ({
            ...s,
            busy: false,
            messages: s.messages.map((m) =>
              m.id === assistantId && m.streaming ? { ...m, streaming: false } : m,
            ),
          }));
        }
      }
    },
    [client, mode, onResult],
  );

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const slot = stateRef.current.snapshot.plan.next;
      await runTurn(trimmed, null, { id: nextId(), role: 'user', text: trimmed, slot });
    },
    [runTurn],
  );

  const editAnswer = useCallback(
    async (messageId: string, text: string) => {
      const trimmed = text.trim();
      const target = stateRef.current.messages.find((m) => m.id === messageId);
      if (!trimmed || !target?.slot || target.role !== 'user') return;
      setState((s) => ({
        ...s,
        messages: s.messages.map((m) => (m.id === messageId ? { ...m, text: trimmed, edited: true } : m)),
      }));
      await runTurn(trimmed, target.slot, null);
    },
    [runTurn],
  );

  const confirm = useCallback(() => {
    const level = stateRef.current.snapshot.resolution.level;
    if (level === null) return;
    const decision: ClinicianDecision = { kind: 'confirmed', level, at: now().toISOString() };
    setState((s) => ({ ...s, decision, decisionStale: false }));
    onDecision?.(decision);
  }, [now, onDecision]);

  const override = useCallback(
    (level: EsiLevel, reason: string): OverrideError | null => {
      const previous = stateRef.current.snapshot.resolution.level;
      if (previous === null) return 'same-level';
      const error = validateOverride({ level, previousLevel: previous, reason });
      if (error) return error;
      const decision: ClinicianDecision = {
        kind: 'overridden',
        level,
        previousLevel: previous,
        reason: reason.trim(),
        at: now().toISOString(),
      };
      setState((s) => ({ ...s, decision, decisionStale: false }));
      onDecision?.(decision);
      return null;
    },
    [now, onDecision],
  );

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setState(initialState(mode));
  }, [mode]);

  const handoverNote = useCallback(() => {
    const s = stateRef.current;
    return buildHandoverNote({
      case: s.snapshot.case,
      fired: s.snapshot.fired,
      resolution: s.snapshot.resolution,
      decision: s.decision,
      now: now(),
    });
  }, [now]);

  return useMemo(
    () => ({
      ...state,
      case: state.snapshot.case,
      pendingSlot: state.snapshot.plan.next,
      send,
      editAnswer,
      confirm,
      override,
      reset,
      handoverNote,
    }),
    [state, send, editAnswer, confirm, override, reset, handoverNote],
  );
}
