import { expect, test } from '@playwright/test';

import {
  COMMENT_200,
  apiTeam,
  login,
  logout,
  measure,
  offscreen,
  results,
  saveComment,
  setScale,
  uniqueTeam,
  vote,
} from './support';

/**
 * Aucun défilement (spec ressenti-sprint) : cas le plus chargé de l'animateur sur portable (échelle 10,
 * commentaire de 200 caractères, messages du Pilotage et du ressenti affichés, sprint clos à 6 votants
 * consulté), et sprint, notes et bouton visibles sans défilement sur téléphone.
 */
async function busiestTeam(request: Parameters<typeof apiTeam>[0]) {
  const team = uniqueTeam('Licorne');
  const api = await apiTeam(request, team);
  await api.scale(10);
  const s1 = await api.open('Sprint 1');
  for (const [pseudo, note] of [
    ['Carole', 6],
    ['Alice', 7],
    ['Bob', 6],
  ] as const)
    await api.vote(s1, pseudo, note);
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
  await api.close();
  const s3 = await api.open('Sprint 3');
  await api.comment(s3, COMMENT_200);
  return team;
}

test.describe('portable 1366 × 600', () => {
  test.use({ viewport: { width: 1366, height: 600 } });

  test('animateur, cas le plus chargé : aucun défilement', async ({ page, request }) => {
    const team = await busiestTeam(request);
    await login(page, 'Carole', team, true);
    expect(await offscreen(page, 'animateur-portable')).toEqual([]);

    await setScale(page, 10);
    await saveComment(page, COMMENT_200);
    await vote(page, 8);
    await page.selectOption('#resultats-sprint', { label: 'Sprint 2 - revue et démo PI4' });
    await expect(page.locator('#resultats-moyenne')).toHaveText('7,5');
    await page.waitForTimeout(900); // fin des animations de la jauge et des jetons

    const r = await results(page);
    expect(r.content).toBe(true);
    const sizes = await measure(page);
    expect(sizes.messages).toBe(2);
    expect(sizes.results).toBeLessThanOrEqual(sizes.height);
    expect(sizes.bottom).toBeLessThanOrEqual(sizes.height);
    expect(sizes.scrolls).toBe(false);
    expect(await offscreen(page, 'animateur-portable')).toEqual([]);
  });
});

test.describe('téléphone 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('animateur : ordre Sprint, Résultats, Pilotage ; saisie sans défilement', async ({
    page,
    request,
  }) => {
    const team = await busiestTeam(request);
    await login(page, 'Carole', team, true);
    const tops = await page.evaluate(() =>
      ['bloc-ressenti', 'bloc-resultats', 'bloc-pilotage'].map(
        (id) => document.getElementById(id)!.getBoundingClientRect().top,
      ),
    );
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(await offscreen(page, 'animateur-telephone')).toEqual([]);
    expect((await measure(page)).horizontal).toBe(false);
  });

  test('membre : sprint, commentaire, notes et bouton sans défilement, avant et après le vote', async ({
    page,
    request,
  }) => {
    const team = await busiestTeam(request);
    await login(page, 'Alice', team);
    expect(await offscreen(page, 'membre')).toEqual([]);
    await vote(page, 9);
    expect(await offscreen(page, 'membre')).toEqual([]);
    expect((await measure(page)).horizontal).toBe(false);
    await logout(page);
  });
});
