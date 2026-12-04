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

// CHROMIUM_PATH (facultatif) : navigateur déjà installé, quand sa version diffère de celle attendue par Playwright
// (session cloud : CHROMIUM_PATH=/opt/pw-browsers/chromium).
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
// Confirmation de clôture (window.confirm) : réponse choisie par le parcours, dernier texte affiché conservé.
let dialogAnswer = true;
let lastDialog = '';
page.on('dialog', async (dialog) => {
  lastDialog = dialog.message();
  if (dialogAnswer) await dialog.accept(); else await dialog.dismiss();
});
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
  check('sans sprint : « Clore le sprint » indisponible', await page.isDisabled('#bouton-cloture'));

  // --- pilotage-sprint ---
  await page.fill('#echelle-valeur', '11');
  await page.click('#form-echelle button');
  check('échelle 11 refusée', (await text('#pilotage-message')).includes('entre 3 et 10'));
  await page.fill('#echelle-valeur', '7');
  await page.click('#form-echelle button');
  check('échelle 7 enregistrée', (await text('#pilotage-message')).includes('de 1 à 7'));
  await page.click('#form-sprint button[type="submit"]');
  check('libellé de sprint vide refusé', (await text('#pilotage-message')).includes('obligatoire'));
  await page.fill('#sprint-libelle', 'Sprint 1');
  await page.click('#form-sprint button[type="submit"]');
  check('sprint ouvert et affiché', (await text('#titre-ressenti')) === 'Sprint 1');
  check('notes de 1 à 7 proposées', (await page.locator('#ressenti-notes input').count()) === 7);
  await page.fill('#commentaire-texte', 'Bonne livraison malgré les absences');
  await page.click('#commentaire-bouton');
  check('commentaire enregistré', (await text('#pilotage-message')).includes('enregistré'));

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
  check('membre : aucune commande de clôture', !(await page.isVisible('#bouton-cloture')));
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
  // Troisième vote sur « Sprint 1 », pour atteindre le seuil d'anonymat (change seuil-anonymat-resultats, D4)
  await login('Bob', 'Licorne');
  await page.click('label[for="note-5"]');
  await page.click('#form-ressenti button');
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

  // --- limites de longueur (pilotage-sprint) et non-défilement (ressenti-sprint) ---
  const COMMENT_200 = 'Sprint réussi : objectif atteint et démo appréciée par les métiers. Vigilance : deux absences '
    + 'et une dépendance livrée tard. Bravo pour l\'entraide ! On garde ce rythme au prochain sprint, merci à tous';
  const inViewport = (selector) => page.evaluate((sel) => {
    const elements = [...document.querySelectorAll(sel)].filter((e) => e.offsetParent !== null);
    return elements.length > 0 && elements.every((e) => {
      const r = e.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= window.innerHeight;
    });
  }, selector);
  // mode : 'animateur-portable' (commentaire dans le Pilotage), 'animateur-telephone' ou 'membre'
  const sprintVisible = async (label, mode) => {
    const withPilotage = mode === 'animateur-portable';
    await page.evaluate(() => window.scrollTo(0, 0));
    const parts = ['#titre-ressenti', '#ressenti-notes label', '#form-ressenti button'];
    if (mode === 'membre') parts.push('#commentaire-lecture');
    if (withPilotage) parts.push('#commentaire-texte');
    if (withPilotage) parts.push('#bloc-pilotage', '#bouton-cloture', '#bloc-resultats');
    const missing = [];
    for (const sel of parts) if (!(await inViewport(sel))) missing.push(sel);
    check(`${label}${missing.length ? ` (hors écran : ${missing.join(', ')})` : ''}`, missing.length === 0);
  };

  await page.click('#bouton-deconnexion');
  await page.setViewportSize({ width: 1366, height: 600 });
  await login('Carole', 'Licorne', true);
  await page.locator('#sprint-libelle').pressSequentially('L'.repeat(40));
  check('libellé : la saisie s\'arrête à 30 caractères', (await page.inputValue('#sprint-libelle')).length === 30);
  await page.fill('#sprint-libelle', 'Sprint 2 - revue et démo PI4');
  await page.click('#form-sprint button[type="submit"]');
  check('libellé de 28 caractères accepté', (await text('#titre-ressenti')) === 'Sprint 2 - revue et démo PI4');
  check(`ouverture : le sprint précédent est clos automatiquement (${await text('#pilotage-message')})`,
    (await text('#pilotage-message')) === '« Sprint 1 » est clos et « Sprint 2 - revue et démo PI4 » est le sprint en cours.');
  await page.locator('#commentaire-texte').pressSequentially('c'.repeat(250));
  check('commentaire : la saisie s\'arrête à 200 caractères', (await page.inputValue('#commentaire-texte')).length === 200);
  check('compteur : 0 caractère restant', (await text('#commentaire-compteur')) === '0 caractère restant');
  await page.fill('#commentaire-texte', 'c'.repeat(150));
  check('compteur : 50 caractères restants après 150', (await text('#commentaire-compteur')) === '50 caractères restants');
  await page.fill('#commentaire-texte', COMMENT_200);
  await page.click('#commentaire-bouton');
  check('commentaire de 200 caractères enregistré', (await text('#pilotage-message')).includes('enregistré') && COMMENT_200.length === 200);
  await page.reload();
  check('compteur juste au chargement d\'un commentaire existant', (await text('#commentaire-compteur')) === '0 caractère restant');
  await sprintVisible('portable 1366×600, animateur : sprint, notes, bouton et Pilotage sans défilement', 'animateur-portable');
  await page.click('label[for="note-8"]');
  await page.click('#form-ressenti button');
  await sprintVisible('portable 1366×600, animateur : toujours sans défilement après validation', 'animateur-portable');
  // Messages de confirmation affichés (Pilotage et ressenti) : aucun défilement vertical
  await page.fill('#echelle-valeur', '10');
  await page.click('#form-echelle button');
  await page.fill('#sprint-libelle', 'Sprint 2 - revue et démo PI4');
  await page.click('#form-sprint button[type="submit"]');
  check(`libellé du sprint en cours ouvert : sans effet (${await text('#pilotage-message')})`,
    (await text('#pilotage-message')) === '« Sprint 2 - revue et démo PI4 » est le sprint en cours.' && (await text('#ressenti-actuel')) === 'Votre note actuelle : 8 sur 10');
  await page.fill('#commentaire-texte', COMMENT_200);
  await page.click('#commentaire-bouton');
  await page.click('label[for="note-8"]');
  await page.click('#form-ressenti button');
  const mesures = await page.evaluate(() => ({
    // hauteur réelle du contenu (le body a une hauteur minimale de 100vh, scrollHeight vaut donc au moins l'écran)
    page: Math.ceil(document.querySelector('.page').getBoundingClientRect().bottom),
    defilement: document.documentElement.scrollHeight > window.innerHeight,
    ecran: window.innerHeight,
    pilotage: Math.round(document.getElementById('bloc-pilotage').getBoundingClientRect().height),
    messages: ['pilotage-message', 'ressenti-message']
      .filter((id) => document.getElementById(id).textContent.trim()).length,
  }));
  check(`portable 1366×600, messages affichés : aucun défilement (contenu ${mesures.page} px sur ${mesures.ecran}, Pilotage ${mesures.pilotage} px, ${mesures.messages} messages)`,
    mesures.messages === 2 && mesures.page <= mesures.ecran && !mesures.defilement);
  await shot('4-animateur-portable.png');

  // --- résultats (spec resultats-sprint) ---
  const resultats = () => page.evaluate(() => ({
    moyenne: document.getElementById('resultats-moyenne').textContent,
    sur: document.getElementById('resultats-sur').textContent,
    votes: document.getElementById('resultats-votes').textContent,
    conversion: document.getElementById('resultats-conversion').hidden ? '' : document.getElementById('resultats-conversion').textContent,
    votants: document.getElementById('resultats-votants').textContent,
    barres: document.querySelectorAll('#resultats-jetons li').length,
    jetons: [...document.querySelectorAll('#resultats-jetons li')].map((li) => li.querySelectorAll('.jeton').length),
    lecteur: [...document.querySelectorAll('#resultats-jetons .visuellement-cache')].map((e) => e.textContent),
    arc: document.querySelectorAll('#resultats-arc .jauge-plein').length,
    humeur: document.getElementById('resultats-humeur').textContent,
    tendance: document.getElementById('resultats-tendance').hidden ? '' : document.getElementById('resultats-tendance').textContent,
    tendanceDetail: document.getElementById('resultats-tendance').getAttribute('aria-label') ?? '',
    vide: document.getElementById('resultats-vide').hidden ? '' : document.getElementById('resultats-vide').textContent,
    attente: document.getElementById('resultats-attente').hidden ? '' : document.getElementById('resultats-attente-message').textContent,
    attenteVotants: document.getElementById('resultats-attente').hidden ? '' : document.getElementById('resultats-attente-votants').textContent,
    contenu: !document.getElementById('resultats-contenu').hidden,
    choix: document.getElementById('resultats-sprint').selectedOptions[0]?.textContent ?? '',
  }));
  check('résultats : bloc visible pour l\'animateur', await page.isVisible('#bloc-resultats'));
  await page.waitForTimeout(800); // fin de l'animation de la jauge
  let r = await resultats();
  const EN_COURS = (n) => `${n} pour l'instant. Les résultats s'afficheront à la clôture du sprint, à partir de 3 votes.`;
  const sansChiffres = async () => !(await page.isVisible('#resultats-arc')) && !(await page.isVisible('#resultats-humeur'))
    && !(await page.isVisible('#resultats-tendance')) && !(await page.isVisible('#resultats-jetons'));
  check(`résultats : sprint en cours par défaut (${r.choix})`, r.choix === 'Sprint 2 - revue et démo PI4 (en cours)');
  check(`sprint ouvert, 1 vote : « ${EN_COURS('1 vote')} » (${r.attente})`, r.attente === EN_COURS('1 vote'));
  check(`sprint ouvert : votants affichés, ni jauge, ni humeur, ni tendance, ni jetons (${r.attenteVotants})`,
    r.attenteVotants === 'Ont voté : Carole' && !r.contenu && await sansChiffres());

  await page.selectOption('#resultats-sprint', 'Sprint 1');
  r = await resultats();
  check(`sprint clos par l'ouverture du suivant : 3, 6 et 5 sur 7 convertis → moyenne 6,5 sur 10 (${r.moyenne})`, r.moyenne === '6,5' && r.votes === '3 votes');
  check(`premier sprint : aucune tendance, humeur « Bonne humeur » (${r.tendance} / ${r.humeur})`, r.tendance === '' && r.humeur === 'Bonne humeur');
  check(`résultats : mention « 3 notes converties » (${r.conversion})`, r.conversion === '3 notes converties depuis une autre échelle');
  check('jetons : 10 notes, notes converties rangées sur 4, 7 et 9', r.barres === 10 && r.lecteur[3] === 'note 4 : 1 vote' && r.lecteur[6] === 'note 7 : 1 vote' && r.lecteur[8] === 'note 9 : 1 vote');
  check('résultats : votants du sprint précédent triés', r.votants === 'Ont voté : Alice, Bob, Carole');
  check('résultats : le sprint de saisie reste le sprint en cours', (await text('#titre-ressenti')) === 'Sprint 2 - revue et démo PI4');
  await page.selectOption('#resultats-sprint', 'Sprint 2 - revue et démo PI4');

  // Onglets supplémentaires du même navigateur (même stockage). Un onglet « figé » ignore les événements storage,
  // pour simuler un écran resté affiché avant la clôture (scénario « Vote envoyé après la clôture »).
  const nouvelOnglet = async () => {
    const onglet = await page.context().newPage();
    await onglet.addInitScript(() => {
      window.__figerOnglet = false;
      window.addEventListener('storage', (event) => { if (window.__figerOnglet) event.stopImmediatePropagation(); });
    });
    await onglet.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
    await onglet.goto(URL_APP);
    if (await onglet.isVisible('#bouton-deconnexion')) await onglet.click('#bouton-deconnexion');
    return onglet;
  };
  const connecterMembre = async (onglet, pseudo) => {
    await onglet.fill('#connexion-pseudo', pseudo);
    await onglet.fill('#connexion-equipe', 'Licorne');
    await onglet.setChecked('#connexion-animateur', false);
    await onglet.click('#form-connexion button');
  };
  const onglet2 = await nouvelOnglet();
  const voteOnglet2 = async (pseudo, note, rester = false) => {
    await connecterMembre(onglet2, pseudo);
    await onglet2.click(`label[for="note-${note}"]`);
    await onglet2.click('#form-ressenti button');
    if (!rester) await onglet2.click('#bouton-deconnexion');
  };
  await connecterMembre(onglet2, 'Dan');
  check('membre : aucun bloc Résultats', !(await onglet2.isVisible('#bloc-resultats')) && !(await onglet2.isVisible('#resultats-moyenne')));
  await onglet2.click('label[for="note-5"]');
  await onglet2.click('#form-ressenti button');
  await page.waitForFunction(() => document.getElementById('resultats-attente-message').textContent.startsWith('2 votes'), null, { timeout: 3000 }).catch(() => {});
  r = await resultats();
  check(`autre onglet : nombre de votes et votants mis à jour sans rechargement (${r.attente} / ${r.attenteVotants})`,
    r.attente === EN_COURS('2 votes') && r.attenteVotants === 'Ont voté : Carole, Dan' && !r.contenu);
  await onglet2.click('#bouton-deconnexion');
  await voteOnglet2('Émilie-Rose', 9);
  await page.waitForFunction(() => document.getElementById('resultats-attente-message').textContent.startsWith('3 votes'), null, { timeout: 3000 }).catch(() => {});
  r = await resultats();
  check(`sprint ouvert, 3 votes : toujours aucun résultat chiffré (${r.attente})`, r.attente === EN_COURS('3 votes') && !r.contenu && await sansChiffres());
  await voteOnglet2('François-Xavier', 7);
  await voteOnglet2('Gwendoline', 10);
  await voteOnglet2('Hippolyte', 6, true); // Hippolyte reste connecté dans l'onglet 2
  await page.waitForFunction(() => document.getElementById('resultats-attente-message').textContent.startsWith('6 votes'), null, { timeout: 3000 }).catch(() => {});
  r = await resultats();
  check(`sprint ouvert, 6 votes : votants seulement (${r.attenteVotants})`, r.attente === EN_COURS('6 votes') && !r.contenu
    && r.attenteVotants.startsWith('Ont voté : Carole, Dan, Émilie-Rose'));

  // Onglet 3, figé : Gwendoline garde l'écran de saisie affiché pendant la clôture
  const onglet3 = await nouvelOnglet();
  await connecterMembre(onglet3, 'Gwendoline');
  await onglet3.evaluate(() => { window.__figerOnglet = true; });

  // --- clôture (change cloture-sprint) ---
  dialogAnswer = false;
  await page.click('#bouton-cloture');
  check(`clôture : texte de confirmation (${lastDialog})`,
    lastDialog === 'Clore « Sprint 2 - revue et démo PI4 » ? Les votes seront figés et les résultats affichés. Cette action est définitive.');
  check('clôture annulée : le sprint reste ouvert', !(await page.isDisabled('#bouton-cloture')) && (await text('#surtitre-ressenti')) === 'Sprint en cours'
    && (await resultats()).attente === EN_COURS('6 votes'));
  dialogAnswer = true;
  await page.click('#bouton-cloture');
  await page.waitForTimeout(800); // fin de l'animation de la jauge
  r = await resultats();
  check(`clôture : « « Sprint 2 - revue et démo PI4 » est clos. » (${await text('#pilotage-message')})`,
    (await text('#pilotage-message')) === '« Sprint 2 - revue et démo PI4 » est clos.' && await page.isDisabled('#bouton-cloture'));
  check(`clôture : résultats affichés aussitôt, 6 votes, moyenne 7,5, tendance ▲ +1,0 (${r.votes}, ${r.moyenne}, ${r.tendance}, ${r.arc} segments)`,
    r.contenu && r.attente === '' && r.votes === '6 votes' && r.moyenne === '7,5' && r.tendance === '▲ +1,0' && r.arc > 0
      && r.jetons.reduce((a, b) => a + b, 0) === 6);
  check(`clôture : sprint signalé « (clos) » dans la liste (${r.choix})`, r.choix === 'Sprint 2 - revue et démo PI4 (clos)');
  check(`animateur, sprint clos : saisie remplacée par le message (${await text('#sprint-clos')})`,
    (await text('#surtitre-ressenti')) === 'Sprint clos' && !(await page.isVisible('#form-ressenti'))
      && (await text('#sprint-clos')) === 'Ce sprint est clos : les votes sont figés. Votre note : 8 sur 10. Ouvrez le prochain sprint dans le bloc Pilotage.');
  await onglet2.waitForSelector('#sprint-clos', { state: 'visible', timeout: 3000 }).catch(() => {});
  check(`autre onglet : la clôture s'affiche sans rechargement (${(await onglet2.textContent('#sprint-clos')).trim()})`,
    !(await onglet2.isVisible('#form-ressenti')) && (await onglet2.textContent('#surtitre-ressenti')) === 'Sprint clos'
      && (await onglet2.textContent('#sprint-clos')).trim() === "Ce sprint est clos : les votes sont figés. Votre note : 6 sur 10. Attendez que l'animateur ouvre le prochain sprint.");
  await onglet3.click('label[for="note-1"]');
  await onglet3.click('#form-ressenti button');
  check(`vote envoyé après la clôture : refusé (${(await onglet3.textContent('#ressenti-message')).trim()})`,
    (await onglet3.textContent('#ressenti-message')).trim() === 'Le sprint « Sprint 2 - revue et démo PI4 » est clos : les votes ne sont plus modifiables.');
  await onglet3.close();
  await onglet2.close();
  await page.waitForTimeout(300);
  r = await resultats();
  check(`résultats figés après le vote refusé (${r.votes}, ${r.moyenne})`, r.votes === '6 votes' && r.moyenne === '7,5');

  await page.fill('#sprint-libelle', 'Sprint 3');
  await page.click('#form-sprint button[type="submit"]');
  r = await resultats();
  check(`nouveau sprint : Résultats revenus au sprint en cours, sans vote (${r.choix} / ${r.vide})`, r.choix === 'Sprint 3 (en cours)' && r.vide === 'Aucun vote enregistré pour ce sprint.');
  check(`ouverture après une clôture : message simple (${await text('#pilotage-message')})`, (await text('#pilotage-message')) === '« Sprint 3 » est le sprint en cours.');
  await page.fill('#sprint-libelle', 'sprint 2 - REVUE et démo PI4');
  await page.click('#form-sprint button[type="submit"]');
  check(`libellé d'un sprint clos : réouverture refusée (${await text('#pilotage-message')})`,
    (await text('#pilotage-message')) === 'Le sprint « Sprint 2 - revue et démo PI4 » existe déjà et il est clos : choisissez un autre libellé.'
      && (await text('#titre-ressenti')) === 'Sprint 3');

  // Cas le plus chargé : échelle 10, commentaire 200 caractères, messages, sprint clos à 6 votants consulté — aucun défilement
  await page.fill('#sprint-libelle', '');
  await page.fill('#commentaire-texte', COMMENT_200);
  await page.click('#commentaire-bouton');
  await page.click('label[for="note-8"]');
  await page.click('#form-ressenti button');
  await page.selectOption('#resultats-sprint', 'Sprint 2 - revue et démo PI4');
  await page.waitForTimeout(800);
  const charge = await page.evaluate(() => ({
    page: Math.ceil(document.querySelector('.page').getBoundingClientRect().bottom),
    resultats: Math.ceil(document.getElementById('bloc-resultats').getBoundingClientRect().bottom),
    defilement: document.documentElement.scrollHeight > window.innerHeight,
    ecran: window.innerHeight,
    messages: ['pilotage-message', 'ressenti-message'].filter((id) => document.getElementById(id).textContent.trim()).length,
  }));
  r = await resultats();
  check(`portable 1366×600, Résultats d'un sprint clos à 6 votants et messages : aucun défilement (contenu ${charge.page} px, Résultats jusqu'à ${charge.resultats} px, sur ${charge.ecran})`,
    r.contenu && charge.messages === 2 && charge.resultats <= charge.ecran && charge.page <= charge.ecran && !charge.defilement);
  await sprintVisible('portable 1366×600, animateur : Pilotage entier, bouton « Clore le sprint » compris', 'animateur-portable');
  await page.waitForTimeout(1000); // fin des animations (jauge, jetons) avant la capture
  await shot('7-resultats-portable.png');
  await page.selectOption('#resultats-sprint', 'Sprint 3');
  await page.click('#bouton-deconnexion');
  await login('Zoé', 'Zèbre', true);
  r = await resultats();
  check(`équipe sans sprint : « Aucun sprint n'a encore été ouvert. » (${r.vide})`, r.vide === "Aucun sprint n'a encore été ouvert." && !(await page.isVisible('#resultats-sprint')));
  await page.click('#bouton-deconnexion');

  // Équipe « Panda » : seuil d'anonymat et tendance sur des sprints clos (changes seuil-anonymat-resultats et cloture-sprint)
  const vote = async (note) => {
    await page.click(`label[for="note-${note}"]`);
    await page.click('#form-ressenti button');
  };
  await login('Paul', 'Panda', true);
  await page.fill('#sprint-libelle', 'Sprint A');
  await page.click('#form-sprint button[type="submit"]');
  for (const [pseudo, note] of [['Ana', 4], ['Béa', 5]]) {
    await page.click('#bouton-deconnexion');
    await login(pseudo, 'Panda');
    await vote(note); // sur l'échelle par défaut, 5
  }
  await page.click('#bouton-deconnexion');
  await login('Paul', 'Panda', true);
  await page.fill('#echelle-valeur', '10');
  await page.click('#form-echelle button');
  r = await resultats();
  const conversionAttente = await page.evaluate(() => {
    const e = document.getElementById('resultats-attente-conversion');
    return e.hidden ? '' : e.textContent;
  });
  check(`conversion, sprint ouvert : mention affichée sans moyenne (${conversionAttente} / ${r.attente})`,
    conversionAttente === '2 notes converties depuis une autre échelle' && r.attente === EN_COURS('2 votes') && !r.contenu);

  // L'animateur donne le 3e vote : 4 sur 5 → 7,75, 5 sur 5 → 10, et 1 sur 10 → moyenne exacte 6,25
  await vote(1);
  r = await resultats();
  check(`vote de l'animateur en 3e : votes et votants mis à jour, sans moyenne (${r.attente})`, r.attente === EN_COURS('3 votes') && !r.contenu);
  await page.click('#bouton-cloture');
  r = await resultats();
  check(`clôture à 3 votes : résultats affichés aussitôt (${r.votes}, ${r.moyenne}, ${r.conversion})`,
    r.contenu && r.votes === '3 votes' && r.moyenne === '6,3' && r.conversion === '2 notes converties depuis une autre échelle');

  // Tendance calculée sur les moyennes affichées : 8,0 − 6,3 = +1,7 (l'écart exact 8 − 6,25 arrondi donnerait +1,8)
  await page.fill('#sprint-libelle', 'Sprint B');
  await page.click('#form-sprint button[type="submit"]');
  await vote(8);
  for (const pseudo of ['Ana', 'Béa']) {
    await page.click('#bouton-deconnexion');
    await login(pseudo, 'Panda');
    await vote(8);
  }
  await page.click('#bouton-deconnexion');
  await login('Paul', 'Panda', true);
  r = await resultats();
  check(`sprint choisi encore ouvert : aucune tendance (${r.tendance} / ${r.attente})`, r.tendance === '' && !r.contenu);
  await page.click('#bouton-cloture');
  r = await resultats();
  check(`tendance sur les moyennes affichées : 8,0 contre 6,3 → « ▲ +1,7 » (${r.moyenne}, ${r.tendance} / ${r.tendanceDetail})`,
    r.moyenne === '8,0' && r.tendance === '▲ +1,7' && r.tendanceDetail === 'Hausse de 1,7 par rapport à Sprint A (6,3)');
  // Changement d'échelle après la clôture : mêmes votes (8, 8, 8 sur 10) recalculés sur 5 → 1 + 7 × 4 / 9 ≈ 4,1
  await page.fill('#echelle-valeur', '5');
  await page.click('#form-echelle button');
  r = await resultats();
  check(`changement d'échelle après la clôture : moyenne recalculée sur 5 (${r.moyenne} ${r.sur}, ${r.votes}, ${r.barres} notes)`,
    r.contenu && r.moyenne === '4,1' && r.sur === 'sur 5' && r.votes === '3 votes' && r.barres === 5);
  await page.click('#bouton-deconnexion');
  await login('Carole', 'Licorne', true);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const order = await page.evaluate(() => document.getElementById('bloc-ressenti').getBoundingClientRect().top
    < document.getElementById('bloc-pilotage').getBoundingClientRect().top);
  check('téléphone, animateur : sprint en cours avant le Pilotage', order);
  const ordreResultats = await page.evaluate(() => {
    const top = (id) => document.getElementById(id).getBoundingClientRect().top;
    return top('bloc-ressenti') < top('bloc-resultats') && top('bloc-resultats') < top('bloc-pilotage');
  });
  check('téléphone, animateur : ordre Sprint, Résultats, Pilotage', ordreResultats);
  await sprintVisible('téléphone, animateur : sprint, notes et bouton sans défilement', 'animateur-telephone');
  await shot('5-animateur-telephone.png');

  await page.click('#bouton-deconnexion');
  await login('Alice', 'Licorne');
  await sprintVisible('téléphone, membre : sprint, commentaire, notes et bouton sans défilement', 'membre');
  await page.click('label[for="note-9"]');
  await page.click('#form-ressenti button');
  await sprintVisible('téléphone, membre : toujours sans défilement après validation', 'membre');
  await shot('6-membre-telephone.png');

  // Clôture de « Sprint 3 » à 2 votes (Carole 8, Alice 9) : confirmation sous le seuil, résultats jamais affichés
  await page.click('#bouton-deconnexion');
  await login('Carole', 'Licorne', true);
  await page.click('#bouton-cloture');
  check(`confirmation sous le seuil (${lastDialog})`,
    lastDialog === 'Clore « Sprint 3 » ? Avec 2 votes, les résultats ne seront jamais affichés (3 votes minimum). Cette action est définitive.');
  r = await resultats();
  check(`sprint clos avec 2 votes : « Sprint clos avec 2 votes : résultats non affichés (3 votes minimum). » (${r.attente})`,
    r.attente === 'Sprint clos avec 2 votes : résultats non affichés (3 votes minimum).' && r.attenteVotants === 'Ont voté : Alice, Carole' && !r.contenu);
  // Commentaire après la clôture : la synthèse de la rétro reste modifiable par l'animateur
  await page.fill('#commentaire-texte', 'Synthèse de la rétro');
  await page.click('#commentaire-bouton');
  check(`commentaire après la clôture : enregistré (${await text('#pilotage-message')})`, (await text('#pilotage-message')) === 'Commentaire enregistré.');
  await page.click('#bouton-deconnexion');
  await login('Alice', 'Licorne');
  check(`téléphone, membre ayant voté, sprint clos : sa note, aucune saisie (${await text('#sprint-clos')})`,
    (await text('#sprint-clos')) === "Ce sprint est clos : les votes sont figés. Votre note : 9 sur 10. Attendez que l'animateur ouvre le prochain sprint."
      && !(await page.isVisible('#form-ressenti')) && await inViewport('#sprint-clos') && await page.isVisible('#commentaire-lecture'));
  check(`membre, sprint clos : commentaire écrit après la clôture, en lecture seule (${await text('#commentaire-lecture-texte')})`,
    (await text('#commentaire-lecture-texte')) === 'Synthèse de la rétro' && !(await page.isVisible('#commentaire-texte')));
  await shot('8-membre-sprint-clos.png');
  await page.click('#bouton-deconnexion');
  await page.setViewportSize({ width: 1366, height: 600 });
  await login('Bob', 'Licorne');
  check(`ordinateur, membre n'ayant pas voté, sprint clos (${await text('#sprint-clos')})`,
    (await text('#sprint-clos')) === "Ce sprint est clos : les votes sont figés. Attendez que l'animateur ouvre le prochain sprint."
      && !(await page.isVisible('#form-ressenti')) && (await text('#surtitre-ressenti')) === 'Sprint clos');

  // --- affichage mobile ---
  await page.setViewportSize({ width: 390, height: 844 });
  check('mobile : pas de défilement horizontal', !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));

  // --- secours si le JavaScript ne se charge pas (ex. ancien store.js en cache) ---
  const secours = await browser.newPage();
  await secours.route(/store\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const ANCIENNE_VERSION = 1;' }));
  await secours.goto(URL_APP);
  await secours.waitForSelector('#erreur-chargement', { state: 'visible', timeout: 5000 }).catch(() => {});
  check('JavaScript incompatible : message « La page n\'a pas pu se charger » au lieu d\'une page vide', await secours.isVisible('#erreur-chargement'));
  await secours.close();
  await page.waitForTimeout(1200);
  check('fonctionnement normal : pas de message de secours', !(await page.isVisible('#erreur-chargement')));

  check(`aucune erreur JavaScript${errors.length ? ` (${errors.join(' | ')})` : ''}`, errors.length === 0);
} finally {
  await browser.close();
  server.close();
}

for (const { label, ok } of results) console.log(`${ok ? '✓' : '✗'} ${label}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} vérifications réussies`);
process.exitCode = failed ? 1 : 0;
