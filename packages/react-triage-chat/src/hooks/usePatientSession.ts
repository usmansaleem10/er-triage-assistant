import type {
  ModeDefinition,
  PatientContext,
  PatientRecord,
  PatientTurnResult,
  QuickReply,
  TurnEvent,
} from '@usmansaleem10/triage-core';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TriageClient } from '../client/client';
import type { ChatMessage } from './types';
import { nextId } from './types';

export const PATIENT_START_REPLIES: readonly QuickReply[] = [
  { value: 'Show my lab reports', label: 'My lab reports' },
  { value: 'When is my next appointment?', label: 'Next appointment' },
  { value: 'Which department should I see for knee pain?', label: 'Find a department' },
  { value: 'What are the opening hours?', label: 'Opening hours' },
];

export interface PatientSessionState {
  readonly patient: PatientRecord | null;
  readonly messages: readonly ChatMessage[];
  readonly context: PatientContext;
  /** True after a red flag: the conversation stops until the user starts over. */
  readonly escalated: boolean;
  readonly busy: boolean;
  readonly error: string | null;
}

export interface PatientSession extends PatientSessionState {
  signIn: (patientId?: string) => Promise<void>;
  signOut: () => void;
  send: (text: string) => Promise<void>;
  reset: () => void;
}

function greeting(mode: ModeDefinition): ChatMessage {
  return { id: nextId(), role: 'assistant', text: mode.greeting, quickReplies: PATIENT_START_REPLIES };
}

export interface UsePatientSessionOptions {
  readonly client: TriageClient;
  readonly mode: ModeDefinition;
  readonly onResult?: (result: PatientTurnResult) => void;
}

/** State and actions for the patient navigation assistant. Nothing is persisted. */
export function usePatientSession({ client, mode, onResult }: UsePatientSessionOptions): PatientSession {
  const [state, setState] = useState<PatientSessionState>({
    patient: null,
    messages: [],
    context: {},
    escalated: false,
    busy: false,
    error: null,
  });
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  });
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const signIn = useCallback(
    async (patientId = 'demo-patient') => {
      setState((s) => ({ ...s, busy: true, error: null }));
      try {
        const { patient } = await client.signIn(patientId);
        setState({
          patient,
          messages: [greeting(mode)],
          context: {},
          escalated: false,
          busy: false,
          error: null,
        });
      } catch (error) {
        setState((s) => ({
          ...s,
          busy: false,
          error: error instanceof Error ? error.message : 'Sign-in failed',
        }));
      }
    },
    [client, mode],
  );

  const signOut = useCallback(() => {
    abortRef.current?.abort();
    setState({ patient: null, messages: [], context: {}, escalated: false, busy: false, error: null });
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setState((s) => ({
      ...s,
      messages: [greeting(mode)],
      context: {},
      escalated: false,
      busy: false,
      error: null,
    }));
  }, [mode]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      const current = stateRef.current;
      if (!trimmed || !current.patient || current.busy || current.escalated) return;
      const assistantId = nextId();
      const controller = new AbortController();
      abortRef.current = controller;
      setState((s) => ({
        ...s,
        busy: true,
        error: null,
        messages: [
          ...s.messages,
          { id: nextId(), role: 'user', text: trimmed },
          { id: assistantId, role: 'assistant', text: '', streaming: true },
        ],
      }));
      const patch = (fn: (m: ChatMessage) => ChatMessage) => {
        setState((s) => ({ ...s, messages: s.messages.map((m) => (m.id === assistantId ? fn(m) : m)) }));
      };
      const onEvent = (event: TurnEvent) => {
        if (event.type === 'token') patch((m) => ({ ...m, text: m.text + event.data.text }));
        if (event.type === 'error')
          patch((m) => ({ ...m, text: event.data.message, streaming: false, tone: 'error' }));
        if (event.type === 'result' && event.data.kind === 'patient') {
          const result = event.data;
          setState((s) => ({
            ...s,
            context: result.context,
            escalated: result.escalation !== null,
            messages: s.messages.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    text: result.reply.text,
                    streaming: false,
                    cards: result.reply.cards,
                    quickReplies: result.reply.quickReplies,
                    tone: result.escalation ? 'emergency' : 'default',
                    notes: result.notes,
                  }
                : m,
            ),
          }));
          onResult?.(result);
        }
      };
      try {
        await client.turn(
          {
            engine: 'patient',
            mode: mode.id,
            patientId: current.patient.id,
            context: current.context.departmentId ? { departmentId: current.context.departmentId } : {},
            text: trimmed,
          },
          onEvent,
          controller.signal,
        );
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : 'Network error';
        patch((m) => ({ ...m, text: m.text || message, streaming: false, tone: 'error' }));
        setState((s) => ({ ...s, error: message }));
      } finally {
        if (!controller.signal.aborted) setState((s) => ({ ...s, busy: false }));
      }
    },
    [client, mode, onResult],
  );

  return useMemo(() => ({ ...state, signIn, signOut, send, reset }), [state, signIn, signOut, send, reset]);
}
