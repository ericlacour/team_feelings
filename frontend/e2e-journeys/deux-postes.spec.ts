import { expect, test, type Page } from '@playwright/test';

import {
  MESSAGES,
  WAITING,
  apiTeam,
  closeSprint,
  login,
  newStation,
  openSprint,
  results,
  saveComment,
  setScale,
  uniqueTeam,
  vote,
} from './support';

/**
 * Deux postes = deux contextes de navigateur (stockages distincts), connectés au même webservice
 * (spec partage-equipe ; scénarios « autre poste » de ressenti-sprint et resultats-sprint).
 * Les mises à jour sans rechargement doivent arriver en moins de 2 s.
 */
const LIVE = { timeout: 2_000 };

test.describe('données partagées entre les postes', () => {
  test('vote depuis un autre poste : l’animateur voit 1 vote et Alice parmi les votants', async ({
    page,
    browser,
  }) => {
    const team = uniqueTeam('Licorne');
    await login(page, 'Carole', team, true);
    await openSprint(page, 'Sprint 12');

    const alice = await newStation(browser);
    await login(alice, 'Alice', team);
    await vote(alice, 4);

    const other = await newStation(browser);
    await login(other, 'Carole', team, true);
    await expect(other.locator('#resultats-attente-message')).toHaveText(WAITING(1));
    await expect(other.locator('#resultats-attente-votants')).toHaveText('Ont voté : Alice');
    await alice.context().close();
    await other.context().close();
  });

  test('reconnexion depuis un autre navigateur : la note est retrouvée', async ({
    page,
    browser,
    request,
  }) => {
    const team = uniqueTeam('Licorne');
    const api = await apiTeam(request, team);
    await api.open('Sprint 12');
    await login(page, 'Alice', team);
    await vote(page, 4);

    const other = await newStation(browser);
    await login(other, 'alice', team);
    await expect(other.locator('#ressenti-actuel')).toHaveText(MESSAGES.feeling.currentNote(4, 5));
    await expect(other.locator('#note-4')).toBeChecked();
    await other.context().close();
  });

  test('note d’un autre membre : ni affichée ni transmise', async ({ page, request }) => {
    const team = uniqueTeam('Licorne');
    const api = await apiTeam(request, team);
    const sprint = await api.open('Sprint 12');
    await api.vote(sprint, 'Bob', 2);

    const bodies: string[] = [];
    page.on('response', async (response) => {
      if (response.url().includes('/api/')) bodies.push(await response.text().catch(() => ''));
    });
    page.on('websocket', (socket) =>
      socket.on('framereceived', (frame) => bodies.push(String(frame.payload))),
    );
    await login(page, 'Alice', team);
    await expect(page.locator('#ressenti-notes input')).toHaveCount(5);
    await page.reload();
    await expect(page.locator('#ressenti-notes input')).toHaveCount(5);
    await expect(page.locator('#ressenti-actuel')).toHaveCount(0);
    expect(bodies.length).toBeGreaterThan(0);
    expect(bodies.join('\n')).not.toMatch(/Bob|"note"\s*:\s*2/);
  });
});

test.describe('écran mis à jour sans rechargement', () => {
  test('ouverture, commentaire et échelle vus par un membre', async ({ page, browser }) => {
    const team = uniqueTeam('Licorne');
    await login(page, 'Carole', team, true);
    const alice = await newStation(browser);
    await login(alice, 'Alice', team);
    await expect(alice.locator('#aucun-sprint')).toBeVisible();

    await openSprint(page, 'Sprint 12');
    await expect(alice.locator('#titre-ressenti')).toHaveText('Sprint 12', LIVE);
    await expect(alice.locator('#ressenti-notes input')).toHaveCount(5, LIVE);

    await saveComment(page, 'Bonne livraison');
    await expect(alice.locator('#commentaire-lecture-texte')).toHaveText('Bonne livraison', LIVE);

    await setScale(page, 10);
    await expect(alice.locator('#ressenti-notes input')).toHaveCount(10, LIVE);
    await alice.context().close();
  });

  test('vote vu par l’animateur : 3 votes et Bob ajouté aux votants', async ({
    page,
    browser,
    request,
  }) => {
    const team = uniqueTeam('Licorne');
    const api = await apiTeam(request, team);
    const sprint = await api.open('Sprint 12');
    await api.vote(sprint, 'Alice', 4);
    await api.vote(sprint, 'Dan', 3);
    await login(page, 'Carole', team, true);
    await expect(page.locator('#resultats-attente-message')).toHaveText(WAITING(2));

    const bob = await newStation(browser);
    await login(bob, 'Bob', team);
    await vote(bob, 5);
    await expect(page.locator('#resultats-attente-message')).toHaveText(WAITING(3), LIVE);
    await expect(page.locator('#resultats-attente-votants')).toHaveText(
      'Ont voté : Alice, Bob, Dan',
    );
    await bob.context().close();
  });

  test('clôture vue par un membre : plus de saisie ; vote envoyé ensuite refusé', async ({
    page,
    browser,
  }) => {
    const team = uniqueTeam('Licorne');
    await login(page, 'Carole', team, true);
    await openSprint(page, 'Sprint 12');
    const alice = await newStation(browser);
    await login(alice, 'Alice', team);
    // Écran resté affiché sans mise à jour (temps réel coupé) : le vote part après la clôture
    const gwen = await newStation(browser);
    await gwen.routeWebSocket(/\/ws\//, (socket) => socket.close());
    await login(gwen, 'Gwendoline', team);
    await expect(gwen.locator('#form-ressenti')).toBeVisible();

    await closeSprint(page);
    await expect(alice.locator('#surtitre-ressenti')).toHaveText(MESSAGES.feeling.closed, LIVE);
    await expect(alice.locator('#form-ressenti')).toHaveCount(0);
    await expect(alice.locator('#sprint-clos')).toHaveText(
      `${MESSAGES.feeling.closedFrozen} ${MESSAGES.feeling.closedNextMember}`,
    );

    await gwen.click('label[for="note-1"]');
    await gwen.click('#form-ressenti button');
    await expect(gwen.locator('#ressenti-message')).toHaveText(
      'Le sprint « Sprint 12 » est clos : les votes ne sont plus modifiables.',
    );
    await alice.context().close();
    await gwen.context().close();
  });

  test('vote depuis un autre onglet du même navigateur : votes et votants mis à jour', async ({
    page,
  }) => {
    const team = uniqueTeam('Licorne');
    await login(page, 'Carole', team, true);
    await openSprint(page, 'Sprint 12');
    await vote(page, 4);
    await expect(page.locator('#resultats-attente-message')).toHaveText(WAITING(1));

    // Même navigateur : l'onglet partage le stockage ; Alice s'y connecte à la place de Carole
    const tab = await page.context().newPage();
    await tab.goto('/equipe');
    await tab.click('#bouton-deconnexion');
    await login(tab, 'Alice', team);
    await vote(tab, 5);
    await expect(page.locator('#resultats-attente-message')).toHaveText(WAITING(2), LIVE);
    await expect(page.locator('#resultats-attente-votants')).toHaveText('Ont voté : Alice, Carole');
  });

  test('clôture vue depuis un autre onglet du même navigateur', async ({ page }) => {
    const team = uniqueTeam('Licorne');
    await login(page, 'Carole', team, true);
    await openSprint(page, 'Sprint 12');
    const tab = await page.context().newPage();
    await tab.goto('/equipe');
    await expect(tab.locator('#form-ressenti')).toBeVisible();
    await closeSprint(page);
    await expect(tab.locator('#surtitre-ressenti')).toHaveText(MESSAGES.feeling.closed, LIVE);
    await expect(tab.locator('#form-ressenti')).toHaveCount(0);
  });

  test('clôture depuis un autre poste : moyenne, humeur et répartition affichées', async ({
    page,
    browser,
    request,
  }) => {
    const team = uniqueTeam('Licorne');
    const api = await apiTeam(request, team);
    const sprint = await api.open('Sprint 12');
    for (const [pseudo, note] of [
      ['Alice', 4],
      ['Bob', 5],
      ['Dan', 3],
    ] as const)
      await api.vote(sprint, pseudo, note);
    await login(page, 'Carole', team, true);
    const other = await newStation(browser);
    await login(other, 'Carole', team, true);
    await expect(other.locator('#resultats-attente-message')).toHaveText(WAITING(3));

    await closeSprint(page);
    await expect(other.locator('#resultats-moyenne')).toHaveText('4,0', LIVE);
    const r = await results(other);
    expect(r.mood).not.toBe('');
    expect(r.tokens.reduce((a, b) => a + b, 0)).toBe(3);
    await other.context().close();
  });

  test('écrans d’une autre équipe : inchangés', async ({ page, browser }) => {
    const licorne = uniqueTeam('Licorne');
    await login(page, 'Alice', licorne);
    const dragon = await newStation(browser);
    await login(dragon, 'Daniel', uniqueTeam('Dragon'), true);
    await expect(page.locator('#aucun-sprint')).toBeVisible();
    const requests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/api/')) requests.push(r.url());
    });
    await openSprint(dragon, 'Sprint 1');
    await page.waitForTimeout(2_000);
    await expect(page.locator('#aucun-sprint')).toBeVisible();
    expect(requests).toEqual([]);
    await dragon.context().close();
  });
});

test.describe('reprise après une perte de connexion', () => {
  /** Temps réel d'Alice coupé à la demande (vers le vrai webservice sinon). */
  async function cuttableSocket(page: Page) {
    const state = { cut: false, close: [] as (() => Promise<void>)[] };
    await page.routeWebSocket(/\/ws\//, (socket) => {
      if (state.cut) {
        void socket.close();
        return;
      }
      socket.connectToServer();
      state.close.push(() => socket.close());
    });
    return {
      cut: async () => {
        state.cut = true;
        await Promise.all(state.close.splice(0).map((close) => close()));
      },
      restore: () => {
        state.cut = false;
      },
    };
  }

  test('connexion perdue : message affiché, puis retiré à la reconnexion', async ({ page }) => {
    const socket = await cuttableSocket(page);
    await login(page, 'Alice', uniqueTeam('Licorne'));
    const lost = page.locator('#connexion-perdue');
    await expect(lost).toBeEmpty();
    await socket.cut();
    await expect(lost).toHaveText(MESSAGES.bar.connectionLost);
    socket.restore();
    await expect(lost).toBeEmpty({ timeout: 15_000 });
  });

  test('coupure pendant une clôture : le sprint apparaît clos au retour', async ({
    page,
    browser,
  }) => {
    const team = uniqueTeam('Licorne');
    const animator = await newStation(browser);
    await login(animator, 'Carole', team, true);
    await openSprint(animator, 'Sprint 12');

    const socket = await cuttableSocket(page);
    await login(page, 'Alice', team);
    await expect(page.locator('#form-ressenti')).toBeVisible();
    await socket.cut();
    await closeSprint(animator);
    await page.waitForTimeout(500);
    await expect(page.locator('#form-ressenti')).toBeVisible();

    socket.restore();
    await expect(page.locator('#surtitre-ressenti')).toHaveText(MESSAGES.feeling.closed, {
      timeout: 15_000,
    });
    await expect(page.locator('#form-ressenti')).toHaveCount(0);
    await animator.context().close();
  });
});
