import { expect, test, type Page } from '@playwright/test';

import {
  MESSAGES,
  WAITING,
  apiTeam,
  closeSprint,
  login,
  logout,
  openSprint,
  results,
  setScale,
  uniqueTeam,
  vote,
} from './support';

/** Fin de l'animation de la jauge et des jetons. */
const settle = (page: Page) => page.waitForTimeout(900);

test('équipe sans sprint : « Aucun sprint n’a encore été ouvert. », sans liste', async ({
  page,
}) => {
  await login(page, 'Zoé', uniqueTeam('Zèbre'), true);
  await expect(page.locator('#resultats-vide')).toHaveText(MESSAGES.results.noSprint);
  await expect(page.locator('#resultats-sprint')).toBeHidden();
});

test('sprint ouvert : votes et votants seulement, même au-delà du seuil', async ({
  page,
  request,
}) => {
  const team = uniqueTeam('Licorne');
  const api = await apiTeam(request, team);
  await api.scale(10);
  const sprint = await api.open('Sprint 2');
  await login(page, 'Carole', team, true);
  await vote(page, 8);

  let r = await results(page);
  expect(r.choice).toBe('Sprint 2 (en cours)');
  expect(r.waiting).toBe(WAITING(1));
  expect(r.waitingVoters).toBe('Ont voté : Carole');
  expect(r.content).toBe(false);

  for (const [pseudo, note] of [
    ['Dan', 5],
    ['Émilie-Rose', 9],
    ['François-Xavier', 7],
    ['Gwendoline', 10],
    ['Hippolyte', 6],
  ] as const)
    await api.vote(sprint, pseudo, note);
  await page.reload();
  await expect(page.locator('#resultats-attente-message')).toHaveText(WAITING(6));
  r = await results(page);
  expect(r.waitingVoters.startsWith('Ont voté : Carole, Dan, Émilie-Rose')).toBe(true);
  expect(r.content).toBe(false);
  expect(r.arc + r.columns).toBe(0);
  expect(r.mood + r.trend).toBe('');
});

test('sprint clos : conversion, jetons, votants triés, tendance et sprint consulté', async ({
  page,
  request,
}) => {
  const team = uniqueTeam('Licorne');
  const api = await apiTeam(request, team);
  await api.scale(7);
  const s1 = await api.open('Sprint 1');
  for (const [pseudo, note] of [
    ['Carole', 3],
    ['Alice', 6],
    ['Bob', 5],
  ] as const)
    await api.vote(s1, pseudo, note);
  await api.scale(10);
  const s2 = await api.open('Sprint 2 - revue et démo PI4');
  for (const [pseudo, note] of [
    ['Carole', 8],
    ['Dan', 5],
    ['Émilie-Rose', 9],
    ['François-Xavier', 7],
    ['Gwendoline', 10],
    ['Hippolyte', 6],
  ] as const)
    await api.vote(s2, pseudo, note);

  await login(page, 'Carole', team, true);
  await page.selectOption('#resultats-sprint', { label: 'Sprint 1' });
  await settle(page);
  let r = await results(page);
  // 3, 6 et 5 sur 7 convertis sur 10 : 4, 7 et 9 → moyenne 6,5 (sprint clos par l'ouverture du suivant)
  expect([r.average, r.votes]).toEqual(['6,5', '3 votes']);
  expect([r.trend, r.mood]).toEqual(['', 'Bonne humeur']);
  expect(r.conversion).toBe(MESSAGES.results.converted(3));
  expect(r.columns).toBe(10);
  expect([r.reader[3], r.reader[6], r.reader[8]]).toEqual([
    'note 4 : 1 vote',
    'note 7 : 1 vote',
    'note 9 : 1 vote',
  ]);
  expect(r.voters).toBe('Ont voté : Alice, Bob, Carole');
  await expect(page.locator('#titre-ressenti')).toHaveText('Sprint 2 - revue et démo PI4');

  await page.selectOption('#resultats-sprint', {
    label: 'Sprint 2 - revue et démo PI4 (en cours)',
  });
  expect(await closeSprint(page)).toBe(
    MESSAGES.pilotage.confirmClose('Sprint 2 - revue et démo PI4', 6, 3),
  );
  await settle(page);
  r = await results(page);
  expect([r.votes, r.average, r.trend]).toEqual(['6 votes', '7,5', '▲ +1,0']);
  expect(r.arc).toBeGreaterThan(0);
  expect(r.tokens.reduce((a, b) => a + b, 0)).toBe(6);
  expect(r.choice).toBe('Sprint 2 - revue et démo PI4 (clos)');

  await openSprint(page, 'Sprint 3');
  await expect(page.locator('#resultats-vide')).toHaveText(MESSAGES.results.noVote);
  expect((await results(page)).choice).toBe('Sprint 3 (en cours)');
});

test('seuil, conversion en attente et tendance sur les moyennes affichées', async ({ page }) => {
  const team = uniqueTeam('Panda');
  await login(page, 'Paul', team, true);
  await openSprint(page, 'Sprint A');
  for (const [pseudo, note] of [
    ['Ana', 4],
    ['Béa', 5],
  ] as const) {
    await logout(page);
    await login(page, pseudo, team);
    await vote(page, note); // sur l'échelle par défaut, 5
  }
  await logout(page);
  await login(page, 'Paul', team, true);
  await setScale(page, 10);
  await expect(page.locator('#resultats-attente-conversion')).toHaveText(
    MESSAGES.results.converted(2),
  );
  let r = await results(page);
  expect([r.waiting, r.content]).toEqual([WAITING(2), false]);

  // 3e vote de l'animateur : 4 sur 5 → 7,75, 5 sur 5 → 10, 1 sur 10 → moyenne exacte 6,25
  await vote(page, 1);
  await expect(page.locator('#resultats-attente-message')).toHaveText(WAITING(3));
  await closeSprint(page);
  await expect(page.locator('#resultats-moyenne')).toHaveText('6,3');
  r = await results(page);
  expect([r.votes, r.conversion]).toEqual(['3 votes', MESSAGES.results.converted(2)]);

  // 8,0 − 6,3 = +1,7 (l'écart exact 8 − 6,25 arrondi donnerait +1,8)
  await openSprint(page, 'Sprint B');
  await vote(page, 8);
  for (const pseudo of ['Ana', 'Béa']) {
    await logout(page);
    await login(page, pseudo, team);
    await vote(page, 8);
  }
  await logout(page);
  await login(page, 'Paul', team, true);
  r = await results(page);
  expect([r.trend, r.content]).toEqual(['', false]);
  await closeSprint(page);
  await expect(page.locator('#resultats-moyenne')).toHaveText('8,0');
  r = await results(page);
  expect(r.trend).toBe('▲ +1,7');
  expect(r.trendDetail).toBe('Hausse de 1,7 par rapport à Sprint A (6,3)');

  // Changement d'échelle après la clôture : 8, 8, 8 sur 10 recalculés sur 5 → 1 + 7 × 4 / 9 ≈ 4,1
  await setScale(page, 5);
  await expect(page.locator('#resultats-moyenne')).toHaveText('4,1');
  r = await results(page);
  expect([r.on, r.votes, r.columns]).toEqual(['sur 5', '3 votes', 5]);
});
