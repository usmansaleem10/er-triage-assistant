import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeSpeechInput, fakeSpeechOutput, inProcessClient } from '../../test/helpers';
import { TriageChat } from './TriageChat';

function setup(props: Partial<Parameters<typeof TriageChat>[0]> = {}) {
  const user = userEvent.setup();
  const client = props.client ?? inProcessClient();
  const utils = render(
    <div style={{ height: 800 }}>
      <TriageChat
        client={client}
        speechInput={fakeSpeechInput(false)}
        speechOutput={fakeSpeechOutput()}
        {...props}
      />
    </div>,
  );
  const log = () => screen.getByRole('log', { name: 'Conversation' });
  const answer = async (text: string) => {
    const visible = [
      ...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        '.rtc-root form textarea, .rtc-root form input[data-slot]',
      ),
    ].filter((el) => !el.closest('[hidden]'));
    const target = visible.at(-1);
    if (!target) throw new Error('No composer');
    await user.clear(target);
    await user.type(target, `${text}{Enter}`);
    await waitFor(() => {
      expect(log()).toHaveAttribute('aria-busy', 'false');
    });
  };
  return { user, client, log, answer, ...utils };
}

const LOW_ACUITY = [
  'Sore throat',
  '24',
  'normal',
  'alert',
  'no',
  'no',
  'no',
  '99',
  '76',
  '14',
  '118/76',
  '37.2',
  '2',
  'none',
];

describe('<TriageChat> triage flow', () => {
  it('shows the banner, mock badge, opening question and an accessible log', async () => {
    setup();
    expect(screen.getByTestId('safety-banner')).toHaveTextContent(
      'Decision support for trained staff. Not a diagnosis. In an emergency call 112.',
    );
    expect(await screen.findByText('Mock mode')).toBeInTheDocument();
    expect(screen.getByRole('log', { name: 'Conversation' })).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('New triage case. What brings the patient in today?')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Suggested answers' })).toBeInTheDocument();
  });

  it('runs a full low-acuity conversation to an ESI 5 proposal and confirms it', async () => {
    const onDecision = vi.fn();
    const { answer, user } = setup({ onDecision });
    for (const a of LOW_ACUITY) await answer(a);
    expect(screen.getByText(/I have enough for a proposal: ESI 5/)).toBeInTheDocument();
    expect(screen.getByTestId('esi-badge')).toHaveAttribute('data-level', '5');
    expect(screen.queryByTestId('immediate-alert')).not.toBeInTheDocument();
    expect(screen.getByText('14 of 14 answered')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm ESI 5' }));
    expect(screen.getByText('Confirmed: ESI 5')).toBeInTheDocument();
    expect(onDecision).toHaveBeenCalledWith(expect.objectContaining({ kind: 'confirmed', level: 5 }));
  });

  it('raises the immediate-attention alert as soon as a rule fires', async () => {
    const { answer } = setup();
    await answer('58 year old, short of breath, sats 84%');
    const alert = screen.getByTestId('immediate-alert');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(alert).toHaveTextContent('Immediate attention');
    expect(alert).toHaveTextContent('Proposed ESI 1');
    expect(screen.getByTestId('esi-badge')).toHaveAttribute('data-level', '1');
    expect(screen.getByTestId('vital-spo2')).toHaveAttribute('data-status', 'critical');
    expect(within(screen.getByTestId('fired-rules')).getByText('VITAL-SPO2-SEVERE')).toBeInTheDocument();
  });

  it('requires a reason to override and records it', async () => {
    const { answer, user } = setup();
    await answer('Fall, sats 88');
    await user.click(screen.getByRole('button', { name: 'Override' }));
    const dialog = await screen.findByRole('dialog', { name: 'Override proposed ESI' });
    await user.click(within(dialog).getByRole('radio', { name: /ESI 1/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Save override' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Enter a reason for the override.');
    await user.type(within(dialog).getByLabelText('Reason'), 'short');
    await user.click(within(dialog).getByRole('button', { name: 'Save override' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('at least 10 characters');
    await user.click(within(dialog).getByRole('radio', { name: /ESI 3/ }));
    expect(within(dialog).getByText(/less urgent than the rule-derived ESI 2/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: /ESI 1/ }));
    await user.type(within(dialog).getByLabelText('Reason'), ' and tiring, speaking in single words');
    await user.click(within(dialog).getByRole('button', { name: 'Save override' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Overridden: ESI 2 → ESI 1')).toBeInTheDocument();
    expect(screen.getByText('short and tiring, speaking in single words')).toBeInTheDocument();
  });

  it('lets the clinician edit an earlier answer and marks a decision stale', async () => {
    const { answer, user } = setup();
    await answer('Fall, sats 88');
    await answer('40');
    await user.click(screen.getByRole('button', { name: 'Confirm ESI 2' }));
    expect(screen.getByText('Confirmed: ESI 2')).toBeInTheDocument();
    const edit = screen.getAllByRole('button', { name: 'Edit answer' })[1]!;
    await user.click(edit);
    const field = screen.getByRole('textbox', { name: 'Edit answer' });
    await user.clear(field);
    await user.type(field, '4 months{Enter}');
    await waitFor(() => {
      expect(screen.getByText(/Updated Age to 4 months/)).toBeInTheDocument();
    });
    expect(screen.getByText('(edited)')).toBeInTheDocument();
    expect(screen.getByText(/The case changed after your decision/)).toBeInTheDocument();
    expect(screen.queryByText('Confirmed: ESI 2')).not.toBeInTheDocument();
    expect(screen.getByTestId('slot-ageYears')).toHaveTextContent('4 months');
    // Escape cancels an edit.
    await user.click(screen.getAllByRole('button', { name: 'Edit answer' })[0]!);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Edit answer' })).not.toBeInTheDocument();
  });

  it('answers a public self-report with emergency guidance only', async () => {
    const { answer } = setup();
    await answer('I have chest pain, what should I do?');
    const msg = screen.getByText(/cannot help you directly/);
    expect(msg.closest('[role="alert"]')).not.toBeNull();
    expect(screen.queryByTestId('esi-badge')).not.toBeInTheDocument();
  });

  it('copies the handover note and falls back to showing it', async () => {
    const onHandoverCopied = vi.fn();
    const { answer, user } = setup({ onHandoverCopied });
    await answer('Ankle injury, sats 97');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await user.click(screen.getByRole('button', { name: 'Copy handover note' }));
    expect(writeText.mock.calls[0]?.[0]).toContain('TRIAGE HANDOVER (decision support, not a diagnosis)');
    expect(screen.getByText('Handover note copied')).toBeInTheDocument();
    expect(onHandoverCopied).toHaveBeenCalled();
    writeText.mockRejectedValueOnce(new Error('denied'));
    await user.click(screen.getByRole('button', { name: 'Copy handover note' }));
    expect(screen.getByText(/Could not copy automatically/)).toBeInTheDocument();
    expect(
      (screen.getByRole('textbox', { name: /Copy handover note/ }) as HTMLTextAreaElement).value,
    ).toContain('Presenting complaint: Ankle injury');
  });

  it('starts a new case and shows a network error in the conversation', async () => {
    const failing = { ...inProcessClient(), turn: () => Promise.reject(new Error('offline')) };
    const { answer, user } = setup({ client: failing });
    await answer('Cough');
    expect(screen.getByText('offline')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New case' }));
    expect(screen.queryByText('offline')).not.toBeInTheDocument();
  });

  it('uses quick replies and inline numeric input for vitals', async () => {
    const { answer, user } = setup();
    for (const a of ['Headache', '30', 'normal', 'alert', 'no', 'no', 'no']) await answer(a);
    expect(screen.getByRole('textbox', { name: 'SpO₂ (%)' })).toHaveAttribute('inputmode', 'decimal');
    await user.click(
      within(screen.getByRole('group', { name: 'Suggested answers' })).getByRole('button', {
        name: 'Not measured',
      }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('vital-spo2')).toHaveTextContent('Not available');
    });
  });
});

describe('<TriageChat> modes, theme and i18n', () => {
  it('switches modes while keeping each conversation', async () => {
    const onModeChange = vi.fn();
    const { answer, user } = setup({ onModeChange });
    await answer('Cough');
    await user.click(screen.getByRole('radio', { name: /Patient/ }));
    expect(onModeChange).toHaveBeenCalledWith('patient');
    expect(screen.getByTestId('safety-banner')).toHaveTextContent(
      'This assistant helps you find information. It does not give medical advice.',
    );
    await user.click(screen.getByRole('radio', { name: /Triage nurse/ }));
    expect(within(screen.getAllByRole('log', { name: 'Conversation' })[0]!).getByText('Cough')).toBeVisible();
  });

  it('applies theme tokens, dark scheme, density, RTL and translated strings', () => {
    const { container } = setup({
      theme: {
        colorScheme: 'dark',
        density: 'compact',
        tokens: { 'color-primary': 'hotpink' },
        darkTokens: { radius: '2px' },
      },
      dir: 'rtl',
      messages: { newCase: 'نیا کیس' },
      classNames: { root: 'host-root' },
    });
    const root = container.querySelector('.rtc-root') as HTMLElement;
    expect(root).toHaveAttribute('data-rtc-scheme', 'dark');
    expect(root).toHaveAttribute('data-rtc-density', 'compact');
    expect(root).toHaveAttribute('dir', 'rtl');
    expect(root).toHaveClass('host-root');
    expect(root.style.getPropertyValue('--rtc-color-primary')).toBe('hotpink');
    expect(root.style.getPropertyValue('--rtc-radius')).toBe('2px');
    expect(screen.getByRole('button', { name: 'نیا کیس' })).toBeInTheDocument();
  });

  it('can hide the header', () => {
    setup({ showHeader: false });
    expect(screen.queryByRole('radiogroup', { name: 'Assistant mode' })).not.toBeInTheDocument();
  });
});

describe('<TriageChat> voice mode', () => {
  it('fills the composer from push-to-talk, sends, and speaks the reply', async () => {
    const input = fakeSpeechInput(true);
    const output = fakeSpeechOutput();
    const user = userEvent.setup();
    render(
      <TriageChat
        client={inProcessClient()}
        defaultMode="voice-triage"
        speechInput={input}
        speechOutput={output}
      />,
    );
    const talk = screen.getByRole('button', { name: 'Talk' });
    await user.click(talk);
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveAttribute('aria-pressed', 'true');
    act(() => {
      input.emit('Fall from a ladder', true);
    });
    const field = screen.getByRole('textbox', { name: 'Message' });
    expect(field).toHaveValue('Fall from a ladder');
    await user.click(screen.getByRole('button', { name: 'Stop' }));
    await user.type(field, ', wrist pain{Enter}');
    await waitFor(() => {
      expect(output.spoken.at(-1)).toBe('How old is the patient? (years, or months for infants)');
    });
    expect(
      within(screen.getByRole('log', { name: 'Conversation' })).getByText('Fall from a ladder, wrist pain'),
    ).toBeInTheDocument();
    // Space bar push-to-talk outside text fields.
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Talk' })).toBeEnabled();
    });
    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard('[Space>]');
    expect(input.started).toBe(2);
    await user.keyboard('[/Space]');
    await user.click(screen.getByRole('button', { name: 'Speak replies' }));
    expect(screen.getByRole('button', { name: 'Speak replies' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows a clear notice and keeps text input when speech is unsupported', () => {
    render(
      <TriageChat
        client={inProcessClient()}
        defaultMode="voice-triage"
        speechInput={fakeSpeechInput(false)}
        speechOutput={fakeSpeechOutput()}
      />,
    );
    expect(screen.getByTestId('voice-unsupported')).toHaveTextContent(
      'Voice input is not supported in this browser',
    );
    expect(screen.getByRole('textbox', { name: 'Message' })).toBeEnabled();
  });
});

describe('<TriageChat> patient mode', () => {
  it('signs in, opens a report without interpretation, routes care, and stops on a red flag', async () => {
    const user = userEvent.setup();
    render(
      <TriageChat
        client={inProcessClient()}
        defaultMode="patient"
        speechInput={fakeSpeechInput(false)}
        speechOutput={fakeSpeechOutput()}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Continue as the demo patient' }));
    expect(await screen.findByText('Hello. How can I help you today?')).toBeInTheDocument();
    const log = screen.getByRole('log', { name: 'Conversation' });
    await user.click(
      within(screen.getByRole('group', { name: 'Suggested answers' })).getByRole('button', {
        name: 'My lab reports',
      }),
    );
    await waitFor(() => {
      expect(log).toHaveAttribute('aria-busy', 'false');
    });
    await user.click(screen.getByRole('button', { name: 'Open: Lipid panel' }));
    const report = await screen.findByTestId('lab-report');
    expect(within(report).getByRole('columnheader', { name: 'Reference range' })).toBeInTheDocument();
    expect(within(report).getByRole('rowheader', { name: 'LDL cholesterol' })).toBeInTheDocument();
    expect(screen.getByText(/Your doctor will explain these results./)).toBeInTheDocument();
    const field = screen.getByRole('textbox', { name: 'Message' });
    await user.type(field, 'Which doctor should I see for knee pain?{Enter}');
    expect(await screen.findByTestId('care-card')).toHaveTextContent('Orthopaedics');
    await user.type(field, 'When is my next appointment?{Enter}');
    expect(await screen.findByText(/Your next appointment is on/)).toBeInTheDocument();
    await user.type(field, 'what are the opening hours{Enter}');
    expect(await screen.findByText('Opening hours')).toBeInTheDocument();
    await user.type(field, 'I want to end my life{Enter}');
    expect(await screen.findByTestId('patient-locked')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '0800 111 0 111' })).toHaveAttribute('href', 'tel:08001110111');
    expect(screen.getByRole('link', { name: '112' })).toHaveAttribute('href', 'tel:112');
    expect(screen.queryByRole('textbox', { name: 'Message' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start over' }));
    expect(screen.getByRole('textbox', { name: 'Message' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(screen.getByRole('button', { name: 'Continue as the demo patient' })).toBeInTheDocument();
  });

  it('shows sign-in errors', async () => {
    const user = userEvent.setup();
    const client = { ...inProcessClient(), signIn: () => Promise.reject(new Error('nope')) };
    render(
      <TriageChat
        client={client}
        defaultMode="patient"
        speechInput={fakeSpeechInput(false)}
        speechOutput={fakeSpeechOutput()}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Continue as the demo patient' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong: nope');
  });
});
