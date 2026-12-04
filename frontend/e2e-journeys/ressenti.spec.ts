import { expect, test } from '@playwright/test';

import {
  MESSAGES,
  apiTeam,
  closeSprint,
  login,
  logout,
  openSprint,
  setScale,
  uniqueTeam,
  vote,
} from './support';

const f = MESSAGES.feeling;

test('vote : note obligatoire, nouvelle note remplaçant l’ancienne, présélectionnée', async ({
  page,
}) => {
  const team = uniqueTeam('Licorne');
  await login(page, 'Carole', team, true);
  await setScale(page, 7);
  await openSprint(page, 'Sprint 1');
  await page.click('#form-ressenti button');
  await expect(page.locator('#ressenti-message')).toContainText('Choisissez une note');
  await vote(page, 3);
  // Le message de confirmation remplace la pastille ; la pastille revient au rechargement
  await expect(page.locator('#ressenti-message')).toHaveText(f.saved(3, 7));
  await page.reload();
  await expect(page.locator('#ressenti-actuel')).toHaveText(f.currentNote(3, 7));
  await logout(page);

  await login(page, 'Alice', team);
  await vote(page, 2);
  await vote(page, 6);
  await page.reload();
  await expect(page.locator('#ressenti-actuel')).toHaveText(f.currentNote(6, 7));
  await expect(page.locator('#note-6')).toBeChecked();
});

test('changement d’échelle : les notes gardent leur échelle d’origine', async ({ page }) => {
  const team = uniqueTeam('Licorne');
  await login(page, 'Carole', team, true);
  await setScale(page, 7);
  await openSprint(page, 'Sprint 1');
  await vote(page, 3);
  await setScale(page, 10);
  await expect(page.locator('#ressenti-notes input')).toHaveCount(10);
  await page.reload();
  await expect(page.locator('#ressenti-actuel')).toHaveText(f.currentNote(3, 7));
});

test('sans sprint ouvert : message adressé au membre, aucune saisie', async ({ page }) => {
  await login(page, 'Alice', uniqueTeam('Licorne'));
  await expect(page.locator('#aucun-sprint')).toHaveText(f.noSprintMember);
  await expect(page.locator('#form-ressenti')).toHaveCount(0);
});

test('sprint clos : sa note pour le membre qui a voté, aucune saisie', async ({
  page,
  request,
}) => {
  const team = uniqueTeam('Licorne');
  const api = await apiTeam(request, team);
  await api.scale(10);
  const sprint = await api.open('Sprint 3');
  await api.vote(sprint, 'Alice', 9);
  await api.close();

  await login(page, 'alice', team);
  await expect(page.locator('#surtitre-ressenti')).toHaveText(f.closed);
  await expect(page.locator('#sprint-clos')).toHaveText(
    `${f.closedFrozen} ${f.closedMine(9, 10)} ${f.closedNextMember}`,
  );
  await expect(page.locator('#form-ressenti')).toHaveCount(0);
  await logout(page);

  await login(page, 'Bob', team);
  await expect(page.locator('#sprint-clos')).toHaveText(`${f.closedFrozen} ${f.closedNextMember}`);
  await expect(page.locator('#form-ressenti')).toHaveCount(0);
});

test('animateur : clôture sous le seuil, confirmation dédiée et résultats jamais affichés', async ({
  page,
  request,
}) => {
  const team = uniqueTeam('Licorne');
  const api = await apiTeam(request, team);
  const sprint = await api.open('Sprint 3');
  await api.vote(sprint, 'Alice', 4);
  await login(page, 'Carole', team, true);
  await vote(page, 3);
  expect(await closeSprint(page)).toBe(MESSAGES.pilotage.confirmClose('Sprint 3', 2, 3));
  await expect(page.locator('#resultats-attente-message')).toHaveText(
    MESSAGES.results.waitingMasked(2, 3),
  );
  await expect(page.locator('#resultats-attente-votants')).toHaveText('Ont voté : Alice, Carole');
  await expect(page.locator('#resultats-contenu')).toHaveCount(0);
});
