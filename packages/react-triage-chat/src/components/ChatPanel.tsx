import type { QuickReply, SlotDefinition } from '@usmansaleem10/triage-core';
import { ArrowUp, Bot, Check, Pencil, X } from 'lucide-react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { useUI } from '../context';
import type { ChatMessage } from '../hooks/types';
import { format } from '../i18n/messages';
import { Button, cx, IconButton } from './ui';

export interface ChatPanelProps {
  readonly messages: readonly ChatMessage[];
  readonly busy: boolean;
  readonly onSend: (text: string) => void;
  readonly quickReplies: readonly QuickReply[];
  readonly placeholder: string;
  /** Renders an inline numeric input for this slot instead of the text box. */
  readonly numericSlot?: SlotDefinition | null;
  readonly onEdit?: (messageId: string, text: string) => void;
  /** When set, the composer is replaced by this notice (for example after an emergency red flag). */
  readonly lockedNotice?: ReactNode;
  /** Extra controls above the composer (voice). */
  readonly composerAddon?: ReactNode;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly renderCards?: (message: ChatMessage) => ReactNode;
  readonly onQuickReply?: (reply: QuickReply) => void;
}

export function ChatPanel(props: ChatPanelProps) {
  const { t, classNames } = useUI();
  const listRef = useRef<HTMLDivElement>(null);
  const streaming = props.messages.some((m) => m.streaming);
  const last = props.messages.at(-1);
  const lastText = last?.text ?? '';

  useEffect(() => {
    const el = listRef.current;
    if (!el || typeof el.scrollTo !== 'function') return;
    el.scrollTo({ top: el.scrollHeight });
  }, [props.messages.length, lastText]);

  return (
    <div className={cx('rtc:flex rtc:min-h-0 rtc:flex-1 rtc:flex-col', classNames.chat)}>
      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-busy={streaming}
        aria-label={t.chatLogLabel}
        tabIndex={0}
        className={cx(
          'rtc:flex rtc:min-h-0 rtc:flex-1 rtc:flex-col rtc:gap-3 rtc:overflow-y-auto rtc:px-4 rtc:py-4',
          classNames.messageList,
        )}
      >
        {props.messages.map((m) => (
          <MessageBubble key={m.id} message={m} onEdit={props.onEdit} busy={props.busy}>
            {props.renderCards?.(m)}
          </MessageBubble>
        ))}
      </div>
      <div
        className={cx(
          'rtc:flex rtc:flex-col rtc:gap-2 rtc:border-t rtc:border-border rtc:bg-background rtc:px-4 rtc:py-3',
          classNames.composer,
        )}
      >
        {props.lockedNotice ?? (
          <>
            {props.quickReplies.length > 0 && (
              <QuickReplies
                replies={props.quickReplies}
                disabled={props.busy}
                onPick={(r) => {
                  if (props.onQuickReply) props.onQuickReply(r);
                  else props.onSend(r.value);
                }}
              />
            )}
            {props.composerAddon}
            <Composer
              value={props.value}
              onValueChange={props.onValueChange}
              onSend={props.onSend}
              busy={props.busy}
              placeholder={props.placeholder}
              numericSlot={props.numericSlot ?? null}
            />
          </>
        )}
      </div>
    </div>
  );
}

function MessageBubble({
  message,
  onEdit,
  busy,
  children,
}: {
  message: ChatMessage;
  onEdit: ((id: string, text: string) => void) | undefined;
  busy: boolean;
  children?: ReactNode;
}) {
  const { t, classNames } = useUI();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.text);
  const inputRef = useRef<HTMLInputElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  if (message.role === 'user') {
    const canEdit = Boolean(onEdit && message.slot) && !busy;
    const save = () => {
      setEditing(false);
      if (draft.trim() && draft.trim() !== message.text) onEdit?.(message.id, draft);
      requestAnimationFrame(() => editButtonRef.current?.focus());
    };
    const cancel = () => {
      setEditing(false);
      setDraft(message.text);
      requestAnimationFrame(() => editButtonRef.current?.focus());
    };
    return (
      <div
        className="rtc:group rtc:flex rtc:items-end rtc:justify-end rtc:gap-1.5 rtc:motion-safe:animate-rtc-in"
        data-role="user"
      >
        {editing ? (
          <form
            className="rtc:flex rtc:w-full rtc:max-w-[85%] rtc:items-center rtc:gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <input
              ref={inputRef}
              aria-label={t.editAnswer}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') cancel();
              }}
              className="rtc:h-9 rtc:min-w-0 rtc:flex-1 rtc:rounded-md rtc:border rtc:border-input rtc:bg-background rtc:px-2.5"
            />
            <IconButton type="submit" label={t.saveEdit} variant="primary" size="sm">
              <Check className="rtc:size-4" aria-hidden />
            </IconButton>
            <IconButton label={t.cancelEdit} size="sm" onClick={cancel}>
              <X className="rtc:size-4" aria-hidden />
            </IconButton>
          </form>
        ) : (
          <>
            {canEdit && (
              <IconButton
                ref={editButtonRef}
                label={t.editAnswer}
                size="sm"
                className="rtc:opacity-60 rtc:group-hover:opacity-100 rtc:focus-visible:opacity-100"
                onClick={() => {
                  setDraft(message.text);
                  setEditing(true);
                }}
              >
                <Pencil className="rtc:size-3.5" aria-hidden />
              </IconButton>
            )}
            <div
              className={cx(
                'rtc:max-w-[85%] rtc:rounded-xl rtc:rounded-ee-sm rtc:bg-user-bubble rtc:px-3 rtc:py-2 rtc:text-user-bubble-foreground rtc:shadow-sm',
                classNames.message,
                classNames.userMessage,
              )}
            >
              <span className="rtc:sr-only">{t.you}: </span>
              <span dir="auto" className="rtc:break-words rtc:whitespace-pre-wrap">
                {message.text}
              </span>
              {message.edited && (
                <span className="rtc:ms-2 rtc:text-[0.6875rem] rtc:opacity-75">({t.edited})</span>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  const tone = message.tone ?? 'default';
  const typing = message.streaming && message.text === '';
  return (
    <div
      className="rtc:flex rtc:items-start rtc:gap-2.5 rtc:motion-safe:animate-rtc-in"
      data-role="assistant"
      data-tone={tone}
    >
      <span
        aria-hidden
        className={cx(
          'rtc:mt-0.5 rtc:flex rtc:size-7 rtc:items-center rtc:justify-center rtc:rounded-full rtc:border',
          tone === 'emergency' || tone === 'alert'
            ? 'rtc:border-danger rtc:bg-danger-soft rtc:text-danger-text'
            : 'rtc:border-border rtc:bg-surface rtc:text-muted-foreground',
        )}
      >
        <Bot className="rtc:size-4" />
      </span>
      <div className="rtc:flex rtc:max-w-[85%] rtc:min-w-0 rtc:flex-col rtc:gap-2">
        <div
          role={tone === 'emergency' ? 'alert' : undefined}
          className={cx(
            'rtc:rounded-xl rtc:rounded-ss-sm rtc:border rtc:px-3 rtc:py-2',
            tone === 'default' && 'rtc:border-border rtc:bg-surface rtc:text-surface-foreground',
            tone === 'alert' && 'rtc:border-danger rtc:bg-danger-soft rtc:text-foreground',
            tone === 'emergency' &&
              'rtc:border-danger rtc:bg-danger-soft rtc:font-medium rtc:text-danger-text',
            tone === 'error' && 'rtc:border-warning rtc:bg-warning-soft rtc:text-warning-text',
            classNames.message,
            classNames.assistantMessage,
          )}
        >
          <span className="rtc:sr-only">{t.assistant}: </span>
          {typing ? (
            <TypingIndicator />
          ) : (
            <span dir="auto" className="rtc:block rtc:break-words rtc:whitespace-pre-wrap">
              {message.text}
            </span>
          )}
        </div>
        {children}
        {message.notes && message.notes.length > 0 && (
          <ul className="rtc:flex rtc:flex-col rtc:gap-1">
            {message.notes.map((note) => (
              <li key={note} className="rtc:text-xs rtc:text-muted-foreground">
                {note}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function TypingIndicator() {
  const { t } = useUI();
  return (
    <span className="rtc:inline-flex rtc:h-5 rtc:items-center rtc:gap-1" data-testid="typing-indicator">
      <span className="rtc:sr-only">{t.typing}</span>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          aria-hidden
          className="rtc:size-1.5 rtc:rounded-full rtc:bg-muted-foreground rtc:motion-safe:animate-rtc-blink"
          style={{ animationDelay: `${String(i * 160)}ms` }}
        />
      ))}
    </span>
  );
}

function QuickReplies({
  replies,
  disabled,
  onPick,
}: {
  replies: readonly QuickReply[];
  disabled: boolean;
  onPick: (r: QuickReply) => void;
}) {
  const { t, classNames } = useUI();
  return (
    <div
      role="group"
      aria-label={t.quickRepliesLabel}
      className={cx('rtc:flex rtc:flex-wrap rtc:gap-1.5', classNames.quickReplies)}
    >
      {replies.map((r) => (
        <button
          key={r.value}
          type="button"
          disabled={disabled}
          onClick={() => {
            onPick(r);
          }}
          className="rtc:h-8 rtc:rounded-full rtc:border rtc:border-border rtc:bg-background rtc:px-3 rtc:text-xs rtc:font-medium rtc:text-foreground rtc:transition-colors rtc:hover:border-primary rtc:hover:bg-primary-soft rtc:disabled:opacity-50"
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

function Composer({
  value,
  onValueChange,
  onSend,
  busy,
  placeholder,
  numericSlot,
}: {
  value: string;
  onValueChange: (v: string) => void;
  onSend: (text: string) => void;
  busy: boolean;
  placeholder: string;
  numericSlot: SlotDefinition | null;
}) {
  const { t } = useUI();
  const hintId = useId();
  const fieldId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${String(Math.min(el.scrollHeight, 160))}px`;
  }, [value]);

  const submit = () => {
    if (busy || !value.trim()) return;
    onSend(value);
    onValueChange('');
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <form
      className="rtc:flex rtc:items-end rtc:gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="rtc:flex rtc:min-w-0 rtc:flex-1 rtc:items-center rtc:rounded-lg rtc:border rtc:border-input rtc:bg-background rtc:focus-within:border-ring rtc:focus-within:outline-2 rtc:focus-within:outline-offset-1 rtc:focus-within:outline-ring">
        {numericSlot ? (
          <>
            <label htmlFor={fieldId} className="rtc:sr-only">
              {format(t.numberLabel, { label: numericSlot.label, unit: numericSlot.unit ?? '' })}
            </label>
            <input
              id={fieldId}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              data-slot={numericSlot.id}
              value={value}
              placeholder={numericSlot.label}
              aria-describedby={hintId}
              onChange={(e) => {
                onValueChange(e.target.value);
              }}
              onKeyDown={onKeyDown}
              className="rtc:h-10 rtc:min-w-0 rtc:flex-1 rtc:bg-transparent rtc:px-3 rtc:tabular-nums rtc:outline-none"
            />
            {numericSlot.unit && (
              <span className="rtc:pe-3 rtc:text-sm rtc:text-muted-foreground" aria-hidden>
                {numericSlot.unit}
              </span>
            )}
          </>
        ) : (
          <>
            <label htmlFor={fieldId} className="rtc:sr-only">
              {t.composerLabel}
            </label>
            <textarea
              id={fieldId}
              ref={textareaRef}
              rows={1}
              dir="auto"
              value={value}
              placeholder={placeholder}
              aria-describedby={hintId}
              onChange={(e) => {
                onValueChange(e.target.value);
              }}
              onKeyDown={onKeyDown}
              className="rtc:max-h-40 rtc:min-h-10 rtc:min-w-0 rtc:flex-1 rtc:bg-transparent rtc:px-3 rtc:py-2 rtc:leading-6 rtc:outline-none"
            />
          </>
        )}
      </div>
      <Button
        type="submit"
        variant="primary"
        aria-label={t.send}
        disabled={busy || !value.trim()}
        className="rtc:h-10 rtc:w-10 rtc:px-0"
      >
        <ArrowUp className="rtc:size-4" aria-hidden />
      </Button>
      <span id={hintId} className="rtc:sr-only">
        {t.composerHint}
      </span>
    </form>
  );
}
