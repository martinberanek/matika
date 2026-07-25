import { expect, test } from '@playwright/test';

test('home page lists the addition-subtraction-20 module and navigates to it', async ({ page }) => {
  await page.goto('./');

  const card = page.getByRole('link', { name: /Sčítání a odčítání do 20/ });
  await expect(card).toBeVisible();

  await card.click();

  await expect(page).toHaveURL(/addition-subtraction-20/);
  await expect(page.getByRole('heading', { name: 'Sčítání a odčítání do 20' })).toBeVisible();
});
