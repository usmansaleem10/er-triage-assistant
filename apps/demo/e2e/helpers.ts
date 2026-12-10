import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

/** Types an answer into the visible composer (text box or inline numeric field) and waits for the reply. */
export async function answer(page: Page, text: string): Promise<void> {
  const field = page
    .locator('.rtc-root form textarea:visible, .rtc-root form input[data-slot]:visible')
    .last();
  await field.fill(text);
  await field.press('Enter');
  await expect(page.getByRole('log', { name: 'Conversation' }).filter({ visible: true })).toHaveAttribute(
    'aria-busy',
    'false',
  );
}

export async function answerAll(page: Page, answers: readonly string[]): Promise<void> {
  for (const a of answers) await answer(page, a);
}

export const HIGH_ACUITY = [
  '67 year old, chest pain and short of breath, sats 88%',
  'increased effort',
  'alert',
  'no',
  'no',
  '118',
  '26',
  '142/88',
  '37.4',
  '7',
  'two or more',
];

export const LOW_ACUITY = [
  'Sore throat for two days',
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
