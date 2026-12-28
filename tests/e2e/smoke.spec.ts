import { expect, test } from '@playwright/test';

test('abre a tela inicial do sobra sem erros', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('#/');

  await expect(page).toHaveTitle('sobra');
  await expect(
    page.getByRole('heading', { name: 'Organize suas finanças conversando' }),
  ).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
  expect(errors).toEqual([]);
});
