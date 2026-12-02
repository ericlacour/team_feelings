// Parcours complet dans un vrai navigateur (tâche 6.2 du change saisie-ressenti-sprint).
// Rejoue les scénarios d'interface des specs connexion, pilotage-sprint et ressenti-sprint.
//
// Prérequis (une seule fois) :  npm install  puis  npx playwright install chromium
// Lancement :                   npm run test:e2e
// Captures d'écran (option) :   npm run test:e2e -- --captures dossier/de/sortie
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const capturesIndex = process.argv.indexOf('--captures');
const CAPTURES = capturesIndex > -1 ? process.argv[capturesIndex + 1] : null;

// Petit serveur statique, pour ne dépendre ni de Python ni d'un autre outil.
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  const file = join(WEB_DIR, path || 'index.html');
  if (!file.startsWith(WEB_DIR)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const URL_APP = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
// Google Fonts bloqué pour un test indépendant du réseau (la page bascule sur la police système).
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

const results = [];
const check = (label, condition) => results.push({ label, ok: Boolean(condition) });
const text = async (sel) => (await page.textContent(sel)).trim();
const shot = async (name, options = {}) => { if (CAPTURES) await page.screenshot({ path: join(CAPTURES, name), ...options }); };
const login = async (pseudo, team, animator = false) => {
  await page.fill('#connexion-pseudo', pseudo);
  await page.fill('#connexion-equipe', team);
  await page.setChecked('#connexion-animateur', animator);
  await page.click('#form-connexion button');
};

try {
  await page.goto(URL_APP);

  // --- connexion ---
  await page.click('#form-connexion button');
  check('connexion : pseudo vide refusé', (await text('#connexion-message')) === 'Le pseudo est obligatoire.');
  await page.fill('#connexion-pseudo', 'Carole');
  await page.click('#form-connexion button');
  check("connexion : équipe vide refusée", (await text('#connexion-message')) === "Le nom d'équipe est obligatoire.");
  await shot('1-connexion.png');

  await login('Carole', 'Licorne', true);
  check('rôle animateur : bloc Pilotage visible', await page.isVisible('#bloc-pilotage'));
  check('nouvelle équipe : échelle par défaut 5', (await page.inputValue('#echelle-valeur')) === '5');
  check('sans sprint : message adressé à l\'animateur', (await text('#aucun-sprint')).includes('Ouvrez un sprint'));
  check('sans sprint : commentaire indisponible', await page.isDisabled('#commentaire-bouton'));

  // --- pilotage-sprint ---
  await page.fill('#echelle-valeur', '11');
  await page.click('#form-echelle button');
  check('échelle 11 refusée', (await text('#echelle-message')).includes('entre 3 et 10'));
  await page.fill('#echelle-valeur', '7');
  await page.click('#form-echelle button');
  check('échelle 7 enregistrée', (await text('#echelle-message')).includes('de 1 à 7'));
  await page.click('#form-sprint button');
  check('libellé de sprint vide refusé', (await text('#sprint-message')).includes('obligatoire'));
  await page.fill('#sprint-libelle', 'Sprint 1');
  await page.click('#form-sprint button');
  check('sprint ouvert et affiché', (await text('#titre-ressenti')) === 'Sprint 1');
  check('notes de 1 à 7 proposées', (await page.locator('#ressenti-notes input').count()) === 7);
  await page.fill('#commentaire-texte', 'Bonne livraison malgré les absences');
  await page.click('#commentaire-bouton');
  check('commentaire enregistré', (await text('#commentaire-message')).includes('enregistré'));

  // --- ressenti-sprint (animateur) ---
  await page.click('#form-ressenti button');
  check('validation sans note refusée', (await text('#ressenti-message')).includes('Choisissez une note'));
  await page.click('label[for="note-3"]');
  await page.click('#form-ressenti button');
  check('l\'animateur note 3 sur 7', (await text('#ressenti-actuel')) === 'Votre note actuelle : 3 sur 7');
  await shot('2-animateur.png', { fullPage: true });

  await page.reload();
  check('session conservée au rechargement', (await text('#equipe-pseudo')) === 'Carole' && await page.isVisible('#bloc-pilotage'));
  await page.click('#bouton-deconnexion');
  check('déconnexion : retour au formulaire', await page.isVisible('#vue-connexion'));

  // --- membre ---
  await login('Alice', '  licorne ');
  check('membre : rejoint l\'équipe existante malgré la casse', (await text('#equipe-nom')) === 'Équipe Licorne');
  check('membre : pas de bloc Pilotage', !(await page.isVisible('#bloc-pilotage')));
  check('membre : commentaire en lecture seule', (await text('#commentaire-lecture-texte')) === 'Bonne livraison malgré les absences');
  check('membre : note de Carole invisible', !(await page.isVisible('#ressenti-actuel')));
  await page.click('label[for="note-2"]');
  await page.click('#form-ressenti button');
  await page.click('label[for="note-6"]');
  await page.click('#form-ressenti button');
  check('membre : la nouvelle note remplace l\'ancienne (2 → 6)', (await text('#ressenti-actuel')) === 'Votre note actuelle : 6 sur 7');
  check('membre : sa note est présélectionnée', await page.isChecked('#note-6'));
  await shot('3-membre.png', { fullPage: true });
  await page.click('#bouton-deconnexion');

  // --- changement d'échelle après saisies ---
  await login('Carole', 'Licorne', true);
  await page.fill('#echelle-valeur', '10');
  await page.click('#form-echelle button');
  check('échelle 10 : notes de 1 à 10 proposées', (await page.locator('#ressenti-notes input').count()) === 10);
  check('échelle 10 : la note de l\'animateur reste 3 sur 7', (await text('#ressenti-actuel')) === 'Votre note actuelle : 3 sur 7');
  await page.click('#bouton-deconnexion');
  await login('ALICE', 'Licorne');
  check('échelle 10 : la note du membre reste 6 sur 7', (await text('#ressenti-actuel')) === 'Votre note actuelle : 6 sur 7');

  // --- affichage mobile ---
  await page.setViewportSize({ width: 390, height: 844 });
  check('mobile : pas de défilement horizontal', !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));

  check(`aucune erreur JavaScript${errors.length ? ` (${errors.join(' | ')})` : ''}`, errors.length === 0);
} finally {
  await browser.close();
  server.close();
}

for (const { label, ok } of results) console.log(`${ok ? '✓' : '✗'} ${label}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} vérifications réussies`);
process.exitCode = failed ? 1 : 0;
