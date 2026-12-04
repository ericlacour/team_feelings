// Tests des vérifications de deploy/smoke.mjs (design D4) : réponses conformes, puis chaque cas d'échec.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  checkConfig,
  checkCorsAccepted,
  checkCorsRefused,
  checkCsp,
  checkHealth,
  checkRewrite,
  checkSecurityHeaders,
  checkSocketAccepted,
  checkSocketRefused,
  checks,
  parseArgs,
  run,
} from './smoke.mjs';

const API = 'https://team-feelings-api.onrender.com';
const APP = 'https://team-feelings-app.onrender.com';
const CSP = `default-src 'self'; connect-src 'self' ${API} wss://team-feelings-api.onrender.com`;
const INDEX = `<html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"></head><body><app-root></app-root></body></html>`;
const SECURE = new Headers({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
});

test('arguments : origines sans / final, les deux obligatoires', () => {
  assert.deepEqual(parseArgs(['--api', `${API}/`, '--app', APP]), { api: API, app: APP });
  assert.throws(() => parseArgs(['--api', API]), /--app est obligatoire/);
  assert.throws(() => parseArgs(['--api', 'pas une adresse', '--app', APP]), /--api n'est pas/);
  assert.throws(() => parseArgs(['--api', `${API}/api`, '--app', APP]), /sans chemin/);
  assert.throws(() => parseArgs(['--api', 'ftp://x', '--app', APP]), /origine http/);
});

test('santé : 200 et {"status":"UP"}', () => {
  assert.equal(checkHealth({ status: 200, body: '{"status":"UP"}' }), null);
  assert.match(checkHealth({ status: 503, body: '' }), /répond 503.*journaux de team-feelings-api/);
  assert.match(checkHealth({ status: 200, body: '<html>' }), /répond 200/);
  assert.match(checkHealth({ status: 200, body: '{"status":"DOWN"}' }), /DATABASE_URL/);
});

test('CORS : seule l’adresse exacte du front est acceptée', () => {
  const answer = (origin) => ({
    headers: new Headers(origin ? { 'Access-Control-Allow-Origin': origin } : {}),
  });
  assert.equal(checkCorsAccepted(answer(APP), APP), null);
  assert.match(checkCorsAccepted(answer(null), APP), /absent.*ALLOWED_ORIGINS.*sans \/ final/);
  assert.match(checkCorsAccepted(answer(`${APP}/`), APP), /ALLOWED_ORIGINS/);
  assert.equal(checkCorsRefused(answer(null)), null);
  assert.match(checkCorsRefused(answer('*')), /origine inconnue.*que l'adresse du front/);
});

test('WebSocket : fermé en 4404 avec l’origine du front, refusé avec une autre', () => {
  assert.equal(checkSocketAccepted({ opened: true, closeCode: 4404 }), null);
  assert.match(checkSocketAccepted({ opened: false, closeCode: 1006 }), /refusé.*ALLOWED_ORIGINS/);
  assert.match(checkSocketAccepted({ opened: true, closeCode: 1011 }), /code 1011 au lieu de 4404/);
  assert.equal(checkSocketRefused({ opened: false, closeCode: 1006 }), null);
  assert.match(
    checkSocketRefused({ opened: true, closeCode: 4404 }),
    /accepté avec une origine inconnue/,
  );
});

test('config.json : apiBaseUrl est l’adresse de l’API', () => {
  assert.equal(checkConfig({ status: 200, body: JSON.stringify({ apiBaseUrl: API }) }, API), null);
  assert.match(
    checkConfig({ status: 200, body: '{"apiBaseUrl":"https://autre.onrender.com"}' }, API),
    /indique https:\/\/autre\.onrender\.com.*API_BASE_URL de team-feelings-app/,
  );
  assert.match(checkConfig({ status: 404, body: 'Not Found' }, API), /réponse 404/);
  assert.match(checkConfig({ status: 200, body: 'pas du JSON' }, API), /illisible/);
});

test('/equipe : index.html grâce à la réécriture', () => {
  assert.equal(checkRewrite({ status: 200, body: INDEX }), null);
  assert.match(checkRewrite({ status: 404, body: 'Not Found' }), /réécriture \/\* → \/index\.html/);
  assert.match(checkRewrite({ status: 200, body: '<html></html>' }), /sans l'application/);
});

test('CSP : autorise l’API en https et wss, et rien d’autre', () => {
  assert.equal(checkCsp(INDEX, API), null);
  assert.match(checkCsp('<html></html>', API), /absente/);
  assert.match(
    checkCsp(INDEX.replaceAll('team-feelings-api', 'autre-api'), API),
    /construit avec une autre API_BASE_URL/,
  );
});

test('en-têtes de sécurité : les trois, avec leur valeur', () => {
  assert.equal(checkSecurityHeaders(SECURE), null);
  const partial = new Headers(SECURE);
  partial.delete('Referrer-Policy');
  partial.set('X-Frame-Options', 'SAMEORIGIN');
  const cause = checkSecurityHeaders(partial);
  assert.match(cause, /x-frame-options: DENY, referrer-policy: no-referrer/);
  assert.doesNotMatch(cause, /nosniff/);
});

test('contrôles dans l’ordre du guide, sans création de données', () => {
  assert.deepEqual(
    checks({ api: API, app: APP }).map(([name]) => name),
    [
      'santé du webservice',
      'CORS : origine du front acceptée',
      'CORS : autre origine refusée',
      'WebSocket : origine du front acceptée',
      'WebSocket : autre origine refusée',
      'front : config.json',
      'front : /equipe, CSP et en-têtes',
    ],
  );
});

test('arguments manquants : message et code 1, sans appel réseau', async () => {
  const lines = [];
  assert.equal(await run(['--app', APP], (line) => lines.push(line)), 1);
  assert.deepEqual(lines, ['--api est obligatoire (adresse du service, par exemple https://…).']);
});
