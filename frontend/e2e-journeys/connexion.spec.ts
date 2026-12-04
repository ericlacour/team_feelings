import { expect, test } from '@playwright/test';

import { MESSAGES, login, logout, openSprint, saveComment, uniqueTeam, vote } from './support';

const m = MESSAGES;

test('connexion : champs obligatoires, rôle animateur, session conservée, déconnexion', async ({
  page,
}) => {
  const team = uniqueTeam('Licorne');
  await page.goto('/');
  await expect(page).toHaveURL(/\/connexion$/);

  await page.click('#form-connexion button');
  await expect(page.locator('#connexion-message')).toHaveText(m.login.pseudoRequired);
  await page.fill('#connexion-pseudo', 'Carole');
  await page.click('#form-connexion button');
  await expect(page.locator('#connexion-message')).toHaveText(m.login.teamRequired);

  await login(page, 'Carole', team, true);
  await expect(page.locator('#equipe-nom')).toHaveText(m.bar.team(team));
  await expect(page.locator('#bloc-pilotage')).toBeVisible();
  await expect(page.locator('#echelle-valeur')).toHaveValue('5');
  await expect(page.locator('#aucun-sprint')).toContainText('Ouvrez un sprint');
  await expect(page.locator('#commentaire-bouton')).toBeDisabled();
  await expect(page.locator('#bouton-cloture')).toBeDisabled();

  await page.reload();
  await expect(page.locator('#equipe-pseudo')).toHaveText('Carole');
  await expect(page.locator('#bloc-pilotage')).toBeVisible();
  await logout(page);
});

test('membre : rejoint l’équipe malgré casse et espaces, sans Pilotage ni Résultats', async ({
  page,
}) => {
  const team = uniqueTeam('Licorne');
  await login(page, 'Carole', team, true);
  await openSprint(page, 'Sprint 1');
  await saveComment(page, 'Bonne livraison malgré les absences');
  await vote(page, 3);
  await logout(page);

  await login(page, 'Alice', `  ${team.toLowerCase()} `);
  await expect(page.locator('#equipe-nom')).toHaveText(m.bar.team(team));
  await expect(page.locator('#equipe-role')).toHaveText(m.bar.member);
  await expect(page.locator('#bloc-pilotage')).toHaveCount(0);
  await expect(page.locator('#bouton-cloture')).toHaveCount(0);
  await expect(page.locator('#bloc-resultats')).toHaveCount(0);
  await expect(page.locator('#commentaire-lecture-texte')).toHaveText(
    'Bonne livraison malgré les absences',
  );
  // La note de Carole n'est pas visible d'Alice
  await expect(page.locator('#ressenti-actuel')).toHaveCount(0);
});

test('page inconnue : redirigée vers la connexion sans session, vers l’équipe avec', async ({
  page,
}) => {
  await page.goto('/nimporte-quoi');
  await expect(page).toHaveURL(/\/connexion$/);
  await login(page, 'Carole', uniqueTeam('Licorne'));
  await page.goto('/connexion');
  await expect(page).toHaveURL(/\/equipe$/);
});
