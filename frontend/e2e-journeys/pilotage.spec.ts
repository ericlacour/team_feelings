import { expect, test } from '@playwright/test';

import {
  COMMENT_200,
  MESSAGES,
  closeSprint,
  login,
  logout,
  openSprint,
  saveComment,
  setScale,
  uniqueTeam,
  vote,
} from './support';

const m = MESSAGES.pilotage;
const f = MESSAGES.feeling;

test('échelle et ouverture de sprint : validations et messages', async ({ page }) => {
  await login(page, 'Carole', uniqueTeam('Licorne'), true);
  const message = page.locator('#pilotage-message');

  await setScale(page, 11);
  await expect(message).toContainText('entre 3 et 10');
  await setScale(page, 7);
  await expect(message).toHaveText(m.scaleSaved(7));

  await page.click('#form-sprint button[type="submit"]');
  await expect(message).toContainText('obligatoire');
  await openSprint(page, 'Sprint 1');
  await expect(message).toHaveText(m.opened('Sprint 1'));
  await expect(page.locator('#titre-ressenti')).toHaveText('Sprint 1');
  await expect(page.locator('#ressenti-notes input')).toHaveCount(7);

  await saveComment(page, 'Bonne livraison malgré les absences');
  await expect(message).toHaveText(m.commentSaved);
});

test('limites de longueur : libellé 30 caractères, commentaire 200 avec compteur', async ({
  page,
}) => {
  await login(page, 'Carole', uniqueTeam('Licorne'), true);
  await openSprint(page, 'Sprint 1');

  await page.locator('#sprint-libelle').pressSequentially('L'.repeat(40));
  await expect(page.locator('#sprint-libelle')).toHaveValue('L'.repeat(30));
  await openSprint(page, 'Sprint 2 - revue et démo PI4');
  await expect(page.locator('#titre-ressenti')).toHaveText('Sprint 2 - revue et démo PI4');
  await expect(page.locator('#pilotage-message')).toHaveText(
    m.openedClosing('Sprint 1', 'Sprint 2 - revue et démo PI4'),
  );

  await page.locator('#commentaire-texte').pressSequentially('c'.repeat(250));
  await expect(page.locator('#commentaire-texte')).toHaveValue('c'.repeat(200));
  await expect(page.locator('#commentaire-compteur')).toHaveText(m.remaining(0));
  await page.fill('#commentaire-texte', 'c'.repeat(150));
  await expect(page.locator('#commentaire-compteur')).toHaveText(m.remaining(50));
  await saveComment(page, COMMENT_200);
  await expect(page.locator('#pilotage-message')).toHaveText(m.commentSaved);

  await page.reload();
  await expect(page.locator('#commentaire-texte')).toHaveValue(COMMENT_200);
  await expect(page.locator('#commentaire-compteur')).toHaveText(m.remaining(0));
});

test('libellés : sprint en cours sans effet, sprint clos jamais rouvert', async ({ page }) => {
  await login(page, 'Carole', uniqueTeam('Licorne'), true);
  await openSprint(page, 'Sprint 2');
  await vote(page, 4);
  await openSprint(page, 'sprint 2');
  await expect(page.locator('#pilotage-message')).toHaveText(m.opened('Sprint 2'));
  await expect(page.locator('#ressenti-actuel')).toHaveText(MESSAGES.feeling.currentNote(4, 5));

  await openSprint(page, 'Sprint 3');
  await openSprint(page, 'SPRINT 2');
  await expect(page.locator('#pilotage-message')).toHaveText(
    'Le sprint « Sprint 2 » existe déjà et il est clos : choisissez un autre libellé.',
  );
  await expect(page.locator('#titre-ressenti')).toHaveText('Sprint 3');
});

test('clôture : confirmation annulable, définitive, commentaire toujours modifiable', async ({
  page,
}) => {
  const team = uniqueTeam('Licorne');
  await login(page, 'Carole', team, true);
  await openSprint(page, 'Sprint 1');
  await vote(page, 4);

  const cancelled = await closeSprint(page, false);
  expect(cancelled).toBe(m.confirmClose('Sprint 1', 1, 3));
  await expect(page.locator('#bouton-cloture')).toBeEnabled();
  await expect(page.locator('#surtitre-ressenti')).toHaveText(MESSAGES.feeling.current);

  await closeSprint(page);
  await expect(page.locator('#pilotage-message')).toHaveText(m.closedDone('Sprint 1'));
  await expect(page.locator('#bouton-cloture')).toBeDisabled();
  await expect(page.locator('#surtitre-ressenti')).toHaveText(MESSAGES.feeling.closed);
  await expect(page.locator('#form-ressenti')).toHaveCount(0);
  await expect(page.locator('#sprint-clos')).toHaveText(
    `${f.closedFrozen} ${f.closedMine(4, 5)} ${f.closedNextAnimator}`,
  );

  // La synthèse de la rétro s'écrit souvent après la clôture
  await saveComment(page, 'Synthèse de la rétro');
  await expect(page.locator('#pilotage-message')).toHaveText(m.commentSaved);
  await logout(page);
  await login(page, 'Alice', team);
  await expect(page.locator('#commentaire-lecture-texte')).toHaveText('Synthèse de la rétro');
  await expect(page.locator('#commentaire-texte')).toHaveCount(0);

  // Ouverture après une clôture : message simple
  await logout(page);
  await login(page, 'Carole', team, true);
  await openSprint(page, 'Sprint 2');
  await expect(page.locator('#pilotage-message')).toHaveText(m.opened('Sprint 2'));
});
