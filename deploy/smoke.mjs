// Contrôle après déploiement (design D4 du change deploiement-render-neon). Node 24, sans dépendance.
//
//   node deploy/smoke.mjs --api https://team-feelings-api.onrender.com --app https://team-feelings-app.onrender.com
//
// Attend le réveil de l'API (3 minutes au plus), puis vérifie la santé, CORS, le WebSocket, config.json,
// la réécriture de /equipe, la CSP et les en-têtes de sécurité du front. Ne crée aucune donnée.
// Affiche OK ou la cause probable de chaque contrôle ; code de sortie 1 au premier échec.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

import { contentSecurityPolicy } from '../frontend/scripts/api-base-url.mjs';

/** Origine sans `/` final pour `--api` et `--app`, en https (ou http pour un essai local). */
export function parseArgs(argv) {
  const value = (name) => {
    const index = argv.indexOf(name);
    return index >= 0 ? argv[index + 1] : undefined;
  };
  const origin = (name) => {
    const raw = value(name);
    if (!raw)
      throw new Error(`${name} est obligatoire (adresse du service, par exemple https://…).`);
    let url;
    try {
      url = new URL(raw);
    } catch {
      throw new Error(`${name} n'est pas une adresse valide : ${raw}`);
    }
    if (!['https:', 'http:'].includes(url.protocol) || url.pathname.replace(/\/+$/, '') !== '') {
      throw new Error(`${name} doit être une origine http(s) sans chemin : ${raw}`);
    }
    return url.origin;
  };
  return { api: origin('--api'), app: origin('--app') };
}

/** Autre origine, refusée par l'API : sert à vérifier que l'API n'accepte pas n'importe quel site. */
export const OTHER_ORIGIN = 'https://origine-inconnue.example';

export const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
};

// Vérifications : fonctions pures sur les réponses, qui renvoient null (OK) ou la cause probable.

export function checkHealth({ status, body }) {
  let json;
  try {
    json = JSON.parse(body);
  } catch {
    json = undefined;
  }
  if (status === 200 && json?.status === 'UP') return null;
  return `/api/health répond ${status} ${body.slice(0, 80)} : vérifier sur Render le déploiement et les journaux de team-feelings-api (DATABASE_URL, migrations).`;
}

export function checkCorsAccepted({ headers }, app) {
  const allowed = headers.get('access-control-allow-origin');
  if (allowed === app) return null;
  return `CORS refusé pour ${app} (Access-Control-Allow-Origin : ${allowed ?? 'absent'}) : ALLOWED_ORIGINS de team-feelings-api doit être exactement l'adresse du front, sans / final.`;
}

export function checkCorsRefused({ headers }) {
  const allowed = headers.get('access-control-allow-origin');
  if (allowed === null) return null;
  return `CORS accepté pour une origine inconnue (Access-Control-Allow-Origin : ${allowed}) : ALLOWED_ORIGINS de team-feelings-api ne doit contenir que l'adresse du front.`;
}

/** `socket` : { opened, closeCode } observés sur une connexion à une équipe inexistante. */
export function checkSocketAccepted({ opened, closeCode }) {
  if (opened && closeCode === 4404) return null;
  if (!opened) {
    return "WebSocket refusé avec l'origine du front : ALLOWED_ORIGINS de team-feelings-api doit être exactement l'adresse du front, sans / final.";
  }
  return `WebSocket fermé avec le code ${closeCode} au lieu de 4404 (équipe inconnue) : vérifier les journaux de team-feelings-api.`;
}

export function checkSocketRefused({ opened }) {
  if (!opened) return null;
  return "WebSocket accepté avec une origine inconnue : ALLOWED_ORIGINS de team-feelings-api ne doit contenir que l'adresse du front.";
}

export function checkConfig({ status, body }, api) {
  let json;
  try {
    json = JSON.parse(body);
  } catch {
    json = undefined;
  }
  if (status === 200 && json?.apiBaseUrl === api) return null;
  const found = status === 200 ? (json?.apiBaseUrl ?? 'illisible') : `réponse ${status}`;
  return `config.json du front indique ${found} au lieu de ${api} : corriger API_BASE_URL de team-feelings-app, puis relancer son déploiement.`;
}

export function checkRewrite({ status, body }) {
  if (status === 200 && body.includes('<app-root')) return null;
  return `/equipe répond ${status} sans l'application : ajouter la réécriture /* → /index.html à team-feelings-app (Redirects/Rewrites).`;
}

export function checkCsp(html, api) {
  const meta = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/);
  const expected = contentSecurityPolicy(api);
  if (meta?.[1] === expected) return null;
  return `CSP du front (${meta?.[1] ?? 'absente'}) différente de « ${expected} » : le front a été construit avec une autre API_BASE_URL ; la corriger, puis relancer le déploiement de team-feelings-app.`;
}

export function checkSecurityHeaders(headers) {
  const missing = Object.entries(SECURITY_HEADERS)
    .filter(([name, value]) => headers.get(name) !== value)
    .map(([name, value]) => `${name}: ${value}`);
  if (missing.length === 0) return null;
  return `En-têtes absents ou différents (${missing.join(', ')}) : les ajouter dans Headers de team-feelings-app.`;
}

// Appels réseau.

const REQUEST_TIMEOUT_MS = 10_000;

async function get(url, init = {}) {
  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    ...init,
  });
  return { status: response.status, headers: response.headers, body: await response.text() };
}

/** Attend que `/api/health` réponde 200, comme l'écran de réveil du front (3 minutes au plus). */
async function waitForApi(api, { giveUpAfterMs = 180_000, pollEveryMs = 3_000, log }) {
  const deadline = Date.now() + giveUpAfterMs;
  let announced = false;
  for (;;) {
    try {
      const response = await get(`${api}/api/health`);
      if (response.status === 200) return response;
      if (Date.now() >= deadline) return response;
    } catch (error) {
      if (Date.now() >= deadline) {
        return { status: 0, headers: new Headers(), body: String(error.cause ?? error.message) };
      }
    }
    if (!announced) {
      log('…  réveil du webservice (jusqu’à 3 minutes)');
      announced = true;
    }
    await new Promise((resolve) => setTimeout(resolve, pollEveryMs));
  }
}

/** Ouvre une connexion WebSocket avec l'origine donnée et observe si elle s'ouvre, puis son code de fermeture. */
function probeSocket(url, origin) {
  return new Promise((resolve) => {
    let opened = false;
    const socket = new WebSocket(url, { headers: { Origin: origin } });
    const timer = setTimeout(() => {
      socket.close();
      resolve({ opened, closeCode: undefined });
    }, REQUEST_TIMEOUT_MS);
    socket.addEventListener('open', () => (opened = true));
    socket.addEventListener('close', (event) => {
      clearTimeout(timer);
      resolve({ opened, closeCode: event.code });
    });
  });
}

const preflight = (api, origin) =>
  get(`${api}/api/teams`, {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'PUT',
      'Access-Control-Request-Headers': 'content-type',
    },
  });

/** Contrôles dans l'ordre ; chacun renvoie null (OK) ou la cause probable. */
export function checks({ api, app }) {
  const ws = `${api.replace(/^http/, 'ws')}/ws/teams/${randomUUID()}`;
  return [
    ['santé du webservice', async (log) => checkHealth(await waitForApi(api, { log }))],
    [
      'CORS : origine du front acceptée',
      async () => checkCorsAccepted(await preflight(api, app), app),
    ],
    [
      'CORS : autre origine refusée',
      async () => checkCorsRefused(await preflight(api, OTHER_ORIGIN)),
    ],
    [
      'WebSocket : origine du front acceptée',
      async () => checkSocketAccepted(await probeSocket(ws, app)),
    ],
    [
      'WebSocket : autre origine refusée',
      async () => checkSocketRefused(await probeSocket(ws, OTHER_ORIGIN)),
    ],
    ['front : config.json', async () => checkConfig(await get(`${app}/config.json`), api)],
    [
      'front : /equipe, CSP et en-têtes',
      async () => {
        const page = await get(`${app}/equipe`);
        return checkRewrite(page) ?? checkCsp(page.body, api) ?? checkSecurityHeaders(page.headers);
      },
    ],
  ];
}

/** Lance les contrôles ; renvoie 0 si tout est OK, 1 au premier échec. */
export async function run(argv, log = console.log) {
  let target;
  try {
    target = parseArgs(argv);
  } catch (error) {
    log(error.message);
    return 1;
  }
  log(`API : ${target.api}\nFront : ${target.app}`);
  for (const [name, check] of checks(target)) {
    let cause;
    try {
      cause = await check(log);
    } catch (error) {
      cause = `aucune réponse (${error.cause?.message ?? error.message}) : vérifier l'adresse et que le service est déployé sur Render.`;
    }
    if (cause) {
      log(`ÉCHEC  ${name}\n       ${cause}`);
      return 1;
    }
    log(`OK     ${name}`);
  }
  log('Tous les contrôles sont OK.');
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await run(process.argv.slice(2));
}
