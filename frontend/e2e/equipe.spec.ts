import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';

/**
 * E2E du front construit avec un webservice simulé (D7) : les cas difficiles à provoquer avec le vrai
 * webservice (webservice injoignable, perte du WebSocket). Réponses reprises des exemples du contrat.
 */
const example = (name: string) => readFileSync(`../contract/examples/${name}.json`, 'utf8');
const TEAM = example('team/licorne');
const STATE = example('team-state/sprint-ouvert-avec-ma-note');
const SPRINTS = example('sprint-list/deux-sprints');
const RESULTS = example('sprint-results/ouvert-quatre-votes');
/** Premier message du serveur à chaque connexion : la révision courante (design D4). */
const CHANGED = example('team-changed/revision-7');
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, POST',
  'Access-Control-Allow-Headers': 'Content-Type',
};

/** Webservice simulé : disponible, ou injoignable tant que `down()` vaut vrai. */
async function mockApi(page: Page, down: () => boolean = () => false) {
  await mockHealth(page);
  await page.route('**/api/teams**', (route) => {
    if (down()) return route.abort('connectionrefused');
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const path = new URL(request.url()).pathname;
    const body = path.endsWith('/state')
      ? STATE
      : path.endsWith('/sprints')
        ? SPRINTS
        : path.endsWith('/results')
          ? RESULTS
          : TEAM;
    return route.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body });
  });
}

/**
 * `/api/health` simulé (spec disponibilite-service) : 200 quand `awake()` vaut vrai, sinon 503, comme
 * Render pendant le réveil du service.
 */
async function mockHealth(page: Page, awake: () => boolean = () => true) {
  await page.route('**/api/health', (route) =>
    route.fulfill({
      status: awake() ? 200 : 503,
      contentType: 'application/json',
      headers: CORS,
      body: awake() ? '{"status":"UP"}' : '{}',
    }),
  );
}

async function login(page: Page, animator = false) {
  await page.goto('/connexion');
  await page.fill('#connexion-pseudo', 'Alice');
  await page.fill('#connexion-equipe', 'Licorne');
  await page.setChecked('#connexion-animateur', animator);
  await page.click('#form-connexion button');
}

test('connexion puis écran équipe de l’animateur, accessibles', async ({ page }) => {
  await mockApi(page);
  await page.routeWebSocket('**/ws/**', (socket) => socket.send(CHANGED));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ce sprint');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await login(page, true);
  await expect(page.locator('#equipe-nom')).toHaveText('Équipe Licorne');
  await expect(page.locator('#titre-ressenti')).toHaveText('Sprint 12');
  await expect(page.locator('#ressenti-actuel')).toHaveText('Votre note actuelle : 4 sur 5');
  await expect(page.locator('#resultats-attente-votants')).toHaveText(
    'Ont voté : alice, Bob, Carole, David',
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('webservice injoignable à la connexion : message, puis connexion une fois rétabli', async ({
  page,
}) => {
  let down = true;
  await mockApi(page, () => down);
  await page.routeWebSocket('**/ws/**', () => undefined);
  await login(page);
  await expect(page.locator('#connexion-message')).toHaveText(
    'Le webservice ne répond pas : vérifiez votre connexion, puis réessayez dans un instant.',
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  down = false;
  await page.click('#form-connexion button');
  await expect(page.locator('#titre-ressenti')).toHaveText('Sprint 12');
});

test('WebSocket perdu : « Connexion perdue », retiré à la reconnexion', async ({ page }) => {
  await mockApi(page);
  // Serveur simulé : répond `teamChanged` à chaque connexion, sauf pendant la coupure, où il garde la
  // nouvelle connexion sans répondre (pas de série de reconnexions refusées) jusqu'à son retour.
  let up = true;
  const sockets: WebSocketRoute[] = [];
  await page.routeWebSocket('**/ws/**', (socket) => {
    sockets.push(socket);
    if (up) socket.send(CHANGED);
  });
  await login(page);
  await expect(page.locator('#titre-ressenti')).toHaveText('Sprint 12');
  const lost = page.locator('#connexion-perdue');
  await expect(lost).toBeEmpty();

  up = false;
  await sockets.at(-1)!.close();
  await expect(lost).toHaveText('Connexion perdue, reconnexion en cours…');
  await expect.poll(() => sockets.length).toBe(2);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  up = true;
  sockets.at(-1)!.send(CHANGED);
  await expect(lost).toBeEmpty();
});

test('service en veille : « Réveil du service… », puis connexion dès qu’il répond', async ({
  page,
}) => {
  let awake = false;
  await mockHealth(page, () => awake);
  await page.goto('/');
  const wake = page.locator('#vue-reveil');
  await expect(wake.getByRole('heading', { level: 1 })).toHaveText('Réveil du service…');
  await expect(wake).toContainText('Ça peut prendre jusqu’à 2 minutes.');
  await expect(page.locator('#form-connexion')).toHaveCount(0);

  awake = true;
  await expect(page.locator('#form-connexion')).toBeVisible();
  await expect(wake).toHaveCount(0);
});

// Analyse axe dans un test à part, terminé sur l'écran de réveil : sous Firefox, la page plantait
// (« Page crashed ») quand l'application quittait cet écran juste après une analyse.
test('écran « Réveil du service… » accessible', async ({ page }) => {
  await mockHealth(page, () => false);
  await page.goto('/');
  await expect(page.locator('#reveil-titre')).toHaveText('Réveil du service…');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('rechargement de l’écran équipe pendant la veille : écran équipe sans reconnexion', async ({
  page,
}) => {
  let awake = true;
  await mockApi(page);
  await mockHealth(page, () => awake); // enregistrée après celle de mockApi : elle l'emporte
  await page.routeWebSocket('**/ws/**', (socket) => socket.send(CHANGED));
  await login(page);
  await expect(page.locator('#titre-ressenti')).toHaveText('Sprint 12');

  awake = false;
  await page.reload();
  await expect(page.locator('#reveil-titre')).toHaveText('Réveil du service…');
  expect(new URL(page.url()).pathname).toBe('/equipe');

  awake = true;
  await expect(page.locator('#equipe-nom')).toHaveText('Équipe Licorne');
  await expect(page.locator('#titre-ressenti')).toHaveText('Sprint 12');
});

test('aucune réponse au bout de 3 minutes : « Le service ne répond pas. », puis nouvel essai', async ({
  page,
}) => {
  let awake = false;
  await page.clock.install();
  await mockHealth(page, () => awake);
  await page.goto('/');
  await expect(page.locator('#reveil-titre')).toHaveText('Réveil du service…');
  await page.clock.runFor(180_000);
  await expect(page.locator('#reveil-titre')).toHaveText('Le service ne répond pas.');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  awake = true;
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.locator('#form-connexion')).toBeVisible();
});
