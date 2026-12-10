import { expect, test } from '@playwright/test';

test('patient mode: reports without interpretation, then a red flag stops the flow', async ({ page }) => {
  await page.goto('/?mode=patient');
  await expect(page.getByTestId('safety-banner')).toHaveText(
    'This assistant helps you find information. It does not give medical advice.',
  );
  await page.getByRole('button', { name: 'Continue as the demo patient' }).click();
  await page.getByRole('button', { name: 'My lab reports' }).click();
  await page.getByRole('button', { name: 'Open: Lipid panel' }).click();
  const report = page.getByTestId('lab-report');
  await expect(report).toContainText('LDL cholesterol');
  await expect(report.getByRole('columnheader', { name: 'Reference range' })).toBeVisible();
  await expect(page.getByText(/Your doctor will explain these results\./).last()).toBeVisible();

  const field = page.getByRole('textbox', { name: 'Message' }).filter({ visible: true });
  await field.fill('Is my LDL too high?');
  await field.press('Enter');
  await expect(page.getByText(/I can't give medical advice/)).toBeVisible();

  await field.fill('I have chest pain and feel faint');
  await field.press('Enter');
  await expect(page.getByRole('alert').filter({ hasText: 'call 112 now' })).toBeVisible();
  await expect(page.getByRole('link', { name: '112' })).toHaveAttribute('href', 'tel:112');
  await expect(page.getByTestId('patient-locked')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Message' }).filter({ visible: true })).toHaveCount(0);
});

test('voice mode: stubbed speech recognition fills an editable transcript', async ({ page }) => {
  await page.addInitScript(() => {
    class FakeRecognition {
      lang = '';
      continuous = false;
      interimResults = false;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        setTimeout(() => {
          const result = Object.assign([{ transcript: 'Fall from a ladder, wrist pain' }], { isFinal: true });
          this.onresult?.({ resultIndex: 0, results: { length: 1, 0: result } });
        }, 50);
      }
      stop() {
        this.onend?.();
      }
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition });
    Object.assign(window, { speechSynthesis: { speak: () => undefined, cancel: () => undefined } });
  });
  await page.goto('/?mode=voice-triage');
  await page.getByRole('button', { name: 'Talk' }).click();
  const field = page.getByRole('textbox', { name: 'Message' }).filter({ visible: true });
  await expect(field).toHaveValue('Fall from a ladder, wrist pain');
  await page.getByRole('button', { name: 'Stop' }).click();
  await field.fill('Fall from a ladder, right wrist pain');
  await field.press('Enter');
  await expect(page.getByRole('log', { name: 'Conversation' }).filter({ visible: true })).toContainText(
    'How old is the patient?',
  );
});

test('voice mode: clear notice when speech recognition is unsupported', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { SpeechRecognition: undefined, webkitSpeechRecognition: undefined });
  });
  await page.goto('/?mode=voice-triage');
  await expect(page.getByTestId('voice-unsupported')).toContainText(
    'Voice input is not supported in this browser',
  );
  await expect(page.getByRole('textbox', { name: 'Message' }).filter({ visible: true })).toBeEditable();
});

test('patient mode and dark theme have no serious accessibility violations', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await page.goto('/?mode=patient&theme=dark');
  await page.getByRole('button', { name: 'Continue as the demo patient' }).click();
  await page.getByRole('button', { name: 'My lab reports' }).click();
  await page.getByRole('button', { name: 'Open: Lipid panel' }).click();
  await expect(page.getByTestId('lab-report')).toBeVisible();
  const results = await new AxeBuilder({ page }).include('.rtc-root').analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
