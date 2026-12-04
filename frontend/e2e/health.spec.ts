import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/** La réponse de santé du contrat, source de vérité des échanges. */
const UP = readFileSync('../contract/examples/health-response/up.json', 'utf8');

test('affiche « Webservice disponible » quand /api/health répond UP', async ({ page }) => {
  await page.route('**/api/health', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: UP,
    }),
  );
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toContainText('ce sprint');
  await expect(page.getByText('Webservice disponible')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('affiche « Webservice injoignable », puis se rétablit avec « Réessayer »', async ({
  page,
}) => {
  let available = false;
  await page.route('**/api/health', (route) =>
    available
      ? route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: UP,
        })
      : route.abort('connectionrefused'),
  );
  await page.goto('/');

  await expect(page.getByText('Webservice injoignable')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  available = true;
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByText('Webservice disponible')).toBeVisible();
});
