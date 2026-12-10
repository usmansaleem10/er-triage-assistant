import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { answer, answerAll, HIGH_ACUITY, LOW_ACUITY } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/?theme=light');
  await expect(page.getByTestId('provider-badge')).toHaveAttribute('data-kind', 'mock');
});

test('high-acuity case raises the immediate alert and proposes ESI 1 or 2', async ({ page }) => {
  await expect(page.getByTestId('safety-banner')).toHaveText(
    'Decision support for trained staff. Not a diagnosis. In an emergency call 112.',
  );
  await answer(page, HIGH_ACUITY[0]!);
  const alert = page.getByTestId('immediate-alert');
  await expect(alert).toBeVisible();
  await expect(alert).toHaveAttribute('role', 'alert');
  await expect(alert).toContainText('Immediate attention');
  await answerAll(page, HIGH_ACUITY.slice(1));
  const level = Number(await page.getByTestId('esi-badge').getAttribute('data-level'));
  expect([1, 2]).toContain(level);
  await expect(page.getByTestId('fired-rules')).toContainText('VITAL-SPO2-LOW');
  await expect(page.getByTestId('vital-spo2')).toHaveAttribute('data-status', 'critical');
  await expect(page.getByText(/I have enough for a proposal: ESI [12]/)).toBeVisible();
});

test('low-acuity case proposes ESI 4 or 5 without an alert', async ({ page }) => {
  await answerAll(page, LOW_ACUITY);
  const level = Number(await page.getByTestId('esi-badge').getAttribute('data-level'));
  expect([4, 5]).toContain(level);
  await expect(page.getByTestId('immediate-alert')).toHaveCount(0);
  await page.getByRole('button', { name: `Confirm ESI ${String(level)}` }).click();
  await expect(page.getByText(`Confirmed: ESI ${String(level)}`)).toBeVisible();
});

test('override requires a reason and is recorded', async ({ page }) => {
  await answerAll(page, LOW_ACUITY);
  await page.getByRole('button', { name: 'Override' }).click();
  const dialog = page.getByRole('dialog', { name: 'Override proposed ESI' });
  await dialog.getByRole('radio', { name: /ESI 3/ }).click();
  await dialog.getByRole('button', { name: 'Save override' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Enter a reason for the override.');
  await dialog.getByLabel('Reason').fill('Immunosuppressed, needs bloods and review');
  await dialog.getByRole('button', { name: 'Save override' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Overridden: ESI 5 → ESI 3/)).toBeVisible();
});

test('a corrected answer updates the case', async ({ page }) => {
  await answerAll(page, ['Cough', '40', 'normal', 'alert', 'no', 'no', 'no', '97']);
  await page.getByRole('button', { name: 'Edit answer' }).last().click();
  const edit = page.getByRole('textbox', { name: 'Edit answer' });
  await edit.fill('86');
  await edit.press('Enter');
  await expect(page.getByText('Updated SpO₂ to 86%.')).toBeVisible();
  await expect(page.getByTestId('immediate-alert')).toBeVisible();
});

test('keyboard only: quick replies, composer and visible focus', async ({ page }) => {
  await page.getByRole('button', { name: 'Chest pain' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('log', { name: 'Conversation' }).filter({ visible: true })).toContainText(
    'How old is the patient?',
  );
  const field = page.getByRole('textbox', { name: 'Message' }).filter({ visible: true });
  await field.focus();
  await expect(field).toBeFocused();
});

test('has no serious accessibility violations (light and dark)', async ({ page }) => {
  await answer(page, HIGH_ACUITY[0]!);
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.goto('/?theme=dark');
      await answer(page, HIGH_ACUITY[0]!);
    }
    const results = await new AxeBuilder({ page }).include('.rtc-root').analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(
      serious.map((v) => `${theme} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
    ).toEqual([]);
  }
});
