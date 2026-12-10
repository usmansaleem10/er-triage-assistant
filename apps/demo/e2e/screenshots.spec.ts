import { expect, test } from '@playwright/test';
import { answerAll, HIGH_ACUITY } from './helpers';

const OUT = '../../docs/screenshots';

for (const theme of ['light', 'dark'] as const) {
  test(`screenshots: triage ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/?theme=${theme}`);
    await answerAll(page, HIGH_ACUITY.slice(0, 4));
    await expect(page.getByTestId('immediate-alert')).toBeVisible();
    await page.screenshot({ path: `${OUT}/triage-${theme}-conversation.png` });
    await answerAll(page, HIGH_ACUITY.slice(4));
    await expect(page.getByTestId('esi-proposal')).toBeVisible();
    await page.screenshot({ path: `${OUT}/triage-${theme}-result.png` });
  });
}

test('screenshots: patient mode', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?mode=patient&theme=light&brand=teal');
  await page.getByRole('button', { name: 'Continue as the demo patient' }).click();
  await page.getByRole('button', { name: 'My lab reports' }).click();
  await page.getByRole('button', { name: 'Open: Lipid panel' }).click();
  await expect(page.getByTestId('lab-report')).toBeVisible();
  await page.screenshot({ path: `${OUT}/patient-light.png` });
});

test('screenshots: mobile and RTL', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?theme=dark&brand=plum&lang=ur');
  await answerAll(page, HIGH_ACUITY.slice(0, 2));
  await page.screenshot({ path: `${OUT}/mobile-dark-rtl.png` });
});
