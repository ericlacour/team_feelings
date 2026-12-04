import {
  expect,
  type APIRequestContext,
  type Browser,
  type Page,
  type Request,
} from '@playwright/test';

import { MESSAGES } from '../src/app/messages.fr';

/** Webservice démarré par playwright.journeys.config.ts. */
export const API = 'http://localhost:8080/api/teams';

export { MESSAGES };

/** Commentaire de 200 caractères, la longueur maximale (spec pilotage-sprint). */
export const COMMENT_200 =
  'Sprint réussi : objectif atteint et démo appréciée par les métiers. Vigilance : deux absences ' +
  "et une dépendance livrée tard. Bravo pour l'entraide ! On garde ce rythme au prochain sprint, merci à tous";

/** Texte d'attente d'un sprint ouvert (spec resultats-sprint). */
export const WAITING = (votes: number) => MESSAGES.results.waitingOpen(votes, 3);

/**
 * Nom d'équipe propre au test : les tests tournent en parallèle sur trois navigateurs avec une même base.
 * Au plus 40 caractères (spec connexion).
 */
export const uniqueTeam = (prefix: string) =>
  `${prefix} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export async function login(page: Page, pseudo: string, team: string, animator = false) {
  track(page);
  if (!page.url().includes('/connexion')) await page.goto('/connexion');
  await page.fill('#connexion-pseudo', pseudo);
  await page.fill('#connexion-equipe', team);
  await page.setChecked('#connexion-animateur', animator);
  await page.click('#form-connexion button');
  await expect(page.locator('#vue-equipe')).toBeVisible();
}

export async function logout(page: Page) {
  await page.click('#bouton-deconnexion');
  await expect(page.locator('#vue-connexion')).toBeVisible();
}

/** Nouveau poste : contexte de navigateur distinct (stockage séparé), page de connexion ouverte. */
export async function newStation(browser: Browser, viewport = { width: 1366, height: 768 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await page.goto('/connexion');
  return page;
}

export async function vote(page: Page, note: number) {
  await page.click(`label[for="note-${note}"]`);
  await page.click('#form-ressenti button');
  await expect(page.locator('#ressenti-message')).toHaveText(
    new RegExp(`(Ressenti enregistré : ${note} sur)|clos`),
  );
}

/** Requêtes REST en cours, par page (les relectures suivent l'écriture de quelques millisecondes). */
const inFlight = new WeakMap<Page, Set<Request>>();

function track(page: Page): Set<Request> {
  let pending = inFlight.get(page);
  if (!pending) {
    const requests = new Set<Request>();
    page.on('request', (r) => {
      if (r.url().startsWith(API)) requests.add(r);
    });
    page.on('requestfinished', (r) => requests.delete(r));
    page.on('requestfailed', (r) => requests.delete(r));
    inFlight.set(page, requests);
    pending = requests;
  }
  return pending;
}

/**
 * Action du Pilotage, terminée comme pour l'utilisateur : réponse du webservice reçue, écran relu
 * (plus aucune requête pendant 100 ms), message affiché.
 */
async function pilotage(page: Page, action: () => Promise<void>) {
  const pending = track(page);
  const write = page.waitForResponse(
    (r) => ['PUT', 'POST'].includes(r.request().method()) && r.url().startsWith(API),
  );
  await action();
  await write;
  await expect
    .poll(
      async () => {
        if (pending.size > 0) return false;
        await page.waitForTimeout(100);
        return pending.size === 0;
      },
      { intervals: [20] },
    )
    .toBe(true);
  await expect(page.locator('#pilotage-message')).not.toBeEmpty();
}

export async function setScale(page: Page, scale: number) {
  await page.fill('#echelle-valeur', String(scale));
  await pilotage(page, () => page.click('#form-echelle button'));
}

export async function openSprint(page: Page, label: string) {
  await page.fill('#sprint-libelle', label);
  await pilotage(page, () => page.click('#form-sprint button[type="submit"]'));
}

export async function saveComment(page: Page, comment: string) {
  await page.fill('#commentaire-texte', comment);
  await pilotage(page, () => page.click('#commentaire-bouton'));
}

/** Clôture confirmée (ou annulée) ; renvoie le texte de la confirmation. */
export async function closeSprint(page: Page, accept = true): Promise<string> {
  const dialog = page.waitForEvent('dialog');
  const click = page.click('#bouton-cloture');
  const shown = await dialog;
  const message = shown.message();
  if (accept) {
    await pilotage(page, async () => {
      await shown.accept();
      await click;
    });
  } else {
    await shown.dismiss();
    await click;
  }
  return message;
}

/** Préparation rapide par le webservice : une équipe, son identifiant, et des appels de pilotage. */
export async function apiTeam(request: APIRequestContext, name: string) {
  const call = async (method: 'put' | 'post', path: string, data?: unknown) => {
    const response = await request[method](API + path, { data });
    expect(response.ok(), `${method.toUpperCase()} ${path} : ${await response.text()}`).toBe(true);
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  };
  const { teamId } = (await call('put', '', { name })) as { teamId: string };
  return {
    teamId,
    scale: (scale: number) => call('put', `/${teamId}/scale`, { scale }),
    open: async (label: string) =>
      ((await call('post', `/${teamId}/sprints`, { label })) as { sprintId: number }).sprintId,
    close: () => call('post', `/${teamId}/sprints/current/close`),
    comment: (sprintId: number, comment: string) =>
      call('put', `/${teamId}/sprints/${sprintId}/comment`, { comment }),
    vote: (sprintId: number, pseudo: string, note: number) =>
      call('put', `/${teamId}/sprints/${sprintId}/feelings`, { pseudo, note }),
  };
}

/** État du bloc Résultats, lu dans le DOM (éléments absents : chaînes vides). */
export function results(page: Page) {
  return page.evaluate(() => {
    const text = (id: string) => document.getElementById(id)?.textContent?.trim() ?? '';
    const items = [...document.querySelectorAll('#resultats-jetons li')];
    const select = document.getElementById('resultats-sprint') as HTMLSelectElement | null;
    return {
      average: text('resultats-moyenne'),
      on: text('resultats-sur'),
      votes: text('resultats-votes'),
      conversion: text('resultats-conversion'),
      voters: text('resultats-votants'),
      columns: items.length,
      tokens: items.map((li) => li.querySelectorAll('.jeton').length),
      reader: [...document.querySelectorAll('#resultats-jetons .visuellement-cache')].map(
        (e) => e.textContent?.trim() ?? '',
      ),
      arc: document.querySelectorAll('#resultats-arc .jauge-plein').length,
      mood: text('resultats-humeur'),
      trend: text('resultats-tendance'),
      trendDetail: document.getElementById('resultats-tendance')?.getAttribute('aria-label') ?? '',
      empty: text('resultats-vide'),
      waiting: text('resultats-attente-message'),
      waitingVoters: text('resultats-attente-votants'),
      waitingConversion: text('resultats-attente-conversion'),
      content: !!document.getElementById('resultats-contenu'),
      choice: select?.selectedOptions[0]?.textContent?.trim() ?? '',
    };
  });
}

/** Tous les éléments visibles correspondant au sélecteur sont entièrement dans l'écran. */
export function inViewport(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const elements = [...document.querySelectorAll<HTMLElement>(sel)].filter(
      (e) => e.getClientRects().length > 0,
    );
    return (
      elements.length > 0 &&
      elements.every((e) => {
        const r = e.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= window.innerHeight;
      })
    );
  }, selector);
}

/**
 * Éléments hors écran sans défilement, selon le mode (spec ressenti-sprint) : animateur sur portable
 * (Pilotage et Résultats compris), animateur sur téléphone, ou membre (commentaire en lecture).
 */
export async function offscreen(
  page: Page,
  mode: 'animateur-portable' | 'animateur-telephone' | 'membre',
) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const parts = ['#titre-ressenti', '#ressenti-notes label', '#form-ressenti button'];
  if (mode === 'membre') parts.push('#commentaire-lecture');
  if (mode === 'animateur-portable')
    parts.push('#commentaire-texte', '#bloc-pilotage', '#bouton-cloture', '#bloc-resultats');
  const missing: string[] = [];
  for (const selector of parts) if (!(await inViewport(page, selector))) missing.push(selector);
  return missing;
}

/** Hauteur du contenu et défilement de la page. */
export function measure(page: Page) {
  return page.evaluate(() => ({
    // Le body a une hauteur minimale de 100vh : on mesure le bas réel du contenu.
    bottom: Math.ceil(document.querySelector('.page')!.getBoundingClientRect().bottom),
    results: Math.ceil(
      document.getElementById('bloc-resultats')?.getBoundingClientRect().bottom ?? 0,
    ),
    scrolls: document.documentElement.scrollHeight > window.innerHeight,
    horizontal: document.documentElement.scrollWidth > window.innerWidth,
    height: window.innerHeight,
    messages: ['pilotage-message', 'ressenti-message'].filter((id) =>
      document.getElementById(id)?.textContent?.trim(),
    ).length,
  }));
}
