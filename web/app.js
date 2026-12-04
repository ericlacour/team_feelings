// Interface — voir design.md, décision D4. Tout accès aux données passe par store.js.
// ?v= : même numéro de version que dans index.html (évite un store.js ancien resté en cache).
import { createStore, createMemoryStorage, DATA_KEY, ANONYMITY_MIN, SCALE_MIN, SCALE_MAX, SPRINT_LABEL_MAX, COMMENT_MAX } from './store.js?v=10';

const SESSION_KEY = 'team_feelings.session';

function safeStorage() {
  try {
    const probe = '__team_feelings__';
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    // Navigation privée stricte ou stockage bloqué : la page reste utilisable, sans persistance.
    return createMemoryStorage();
  }
}

const storage = safeStorage();
const store = createStore(storage);
const $ = (id) => document.getElementById(id);

// --- Session -----------------------------------------------------------------

function readSession() {
  try {
    const session = JSON.parse(storage.getItem(SESSION_KEY));
    return session && session.pseudo && session.team ? session : null;
  } catch {
    return null;
  }
}

function writeSession(session) {
  if (session) storage.setItem(SESSION_KEY, JSON.stringify(session));
  else storage.removeItem(SESSION_KEY);
}

let session = readSession();
let state = null; // dernier état de l'équipe renvoyé par le store
let selectedSprint = null; // sprint consulté dans le bloc Résultats (null = sprint en cours)

// --- Messages ----------------------------------------------------------------

function showMessage(element, text, kind = '') {
  element.textContent = text;
  element.classList.remove('erreur', 'succes');
  if (kind) element.classList.add(kind);
}

function clearMessages() {
  for (const id of ['connexion-message', 'pilotage-message', 'ressenti-message']) {
    showMessage($(id), '');
  }
}

async function run(messageElement, action, successText) {
  try {
    await action();
    if (successText) showMessage(messageElement, successText, 'succes');
    return true;
  } catch (error) {
    showMessage(messageElement, error.name === 'StoreError' ? error.message : 'Une erreur inattendue est survenue.', 'erreur');
    if (error.name !== 'StoreError') console.error(error);
    return false;
  }
}

// --- Rendu -------------------------------------------------------------------

function showView(name) {
  $('vue-connexion').hidden = name !== 'connexion';
  $('vue-equipe').hidden = name !== 'equipe';
}

function renderLogin() {
  showView('connexion');
  $('form-connexion').reset();
  $('connexion-pseudo').focus();
}

function renderNotes(scale, selected) {
  const container = $('ressenti-notes');
  container.replaceChildren();
  for (let note = 1; note <= scale; note += 1) {
    const id = `note-${note}`;
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'note', id, value: String(note) });
    if (note === selected) input.checked = true;
    const label = Object.assign(document.createElement('label'), { htmlFor: id, textContent: String(note) });
    label.setAttribute('aria-label', `${note} sur ${scale}`);
    container.append(input, label);
  }
}

function render() {
  showView('equipe');
  const isAnimator = session.role === 'animateur';
  const sprint = state.sprint;

  $('equipe-nom').textContent = `Équipe ${state.name}`;
  $('equipe-pseudo').textContent = session.pseudo;
  $('equipe-role').textContent = isAnimator ? 'Animateur' : 'Membre';

  // Pilotage (animateur uniquement)
  $('bloc-pilotage').hidden = !isAnimator;
  if (isAnimator) {
    $('echelle-valeur').value = String(state.scale);
    $('commentaire-texte').value = sprint ? sprint.comment : '';
    $('commentaire-texte').disabled = !sprint;
    $('commentaire-bouton').disabled = !sprint;
    $('commentaire-texte').placeholder = sprint
      ? "Votre synthèse du sprint pour l'équipe"
      : "Ouvrez d'abord un sprint pour saisir un commentaire.";
    updateCounter();
    $('bouton-cloture').disabled = !sprint || sprint.closed;
  }

  // Sprint en cours et ressenti (tous les rôles) ; sprint clos : votes figés (change cloture-sprint, D6)
  const closed = Boolean(sprint && sprint.closed);
  $('surtitre-ressenti').textContent = closed ? 'Sprint clos' : 'Sprint en cours';
  $('titre-ressenti').textContent = sprint ? sprint.label : 'Aucun sprint';
  $('aucun-sprint').hidden = Boolean(sprint);
  $('aucun-sprint').textContent = isAnimator
    ? "Aucun sprint n'est ouvert pour le moment. Ouvrez un sprint dans le bloc Pilotage."
    : "Aucun sprint n'est ouvert pour le moment. Attendez que l'animateur ouvre le sprint.";
  $('form-ressenti').hidden = !sprint || closed;
  $('sprint-clos').hidden = !closed;
  if (closed) {
    const mine = sprint.myFeeling;
    $('sprint-clos').textContent = [
      'Ce sprint est clos : les votes sont figés.',
      mine ? `Votre note : ${mine.note} sur ${mine.scale}.` : '',
      isAnimator ? 'Ouvrez le prochain sprint dans le bloc Pilotage.' : "Attendez que l'animateur ouvre le prochain sprint.",
    ].filter(Boolean).join(' ');
  }

  const comment = sprint ? sprint.comment : '';
  $('commentaire-lecture').hidden = isAnimator || !comment;
  $('commentaire-lecture-texte').textContent = comment;

  if (sprint && !closed) {
    const mine = sprint.myFeeling;
    const preselect = mine && mine.scale === state.scale ? mine.note : null;
    renderNotes(state.scale, preselect);
    // Le message de confirmation, s'il est affiché, remplace la pastille (même information, une seule ligne)
    $('ressenti-actuel').hidden = !mine || $('ressenti-message').textContent !== '';
    $('ressenti-actuel').textContent = mine ? `Votre note actuelle : ${mine.note} sur ${mine.scale}` : '';
  }
}

function updateCounter() {
  const remaining = COMMENT_MAX - $('commentaire-texte').value.length;
  $('commentaire-compteur').textContent = `${remaining} caractère${remaining > 1 ? 's' : ''} restant${remaining > 1 ? 's' : ''}`;
}

async function refresh() {
  state = await store.getTeamState(session.team, session.pseudo);
  render();
  await refreshResults();
}

// --- Résultats (animateur) — spec resultats-sprint, design D4 à D6 -------------

const VOTANTS_MAX_CARACTERES = 110; // environ deux lignes en 12 px dans la carte

const formatAverage = (value) => value.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const plural = (count, singular, pluralForm) => `${count} ${count > 1 ? pluralForm : singular}`;

async function refreshResults() {
  const isAnimator = session && session.role === 'animateur';
  $('bloc-resultats').hidden = !isAnimator;
  if (!isAnimator) return;

  const sprints = await store.listSprints(session.team);
  const select = $('resultats-sprint');
  if (!sprints.length) {
    select.hidden = true;
    $('resultats-contenu').hidden = true;
    $('resultats-attente').hidden = true;
    showEmptyResults("Aucun sprint n'a encore été ouvert.");
    return;
  }

  if (!sprints.some((sprint) => sprint.label === selectedSprint)) selectedSprint = null;
  const current = sprints.find((sprint) => sprint.current) ?? sprints[0];
  const shown = selectedSprint ?? current.label;

  select.hidden = false;
  select.replaceChildren(...sprints.map((sprint) => Object.assign(document.createElement('option'), {
    value: sprint.label,
    textContent: sprint.current ? `${sprint.label} (${sprint.closed ? 'clos' : 'en cours'})` : sprint.label,
    selected: sprint.label === shown,
  })));

  renderResults(await store.getSprintResults(session.team, shown));
}

function showEmptyResults(text) {
  $('resultats-vide').hidden = false;
  $('resultats-vide').textContent = text;
}

// --- Jauge d'humeur, tendance et jetons — change jauge-humeur-resultats ---------

const MOODS = [[0.2, 'Sprint difficile'], [0.4, 'Mitigé'], [0.6, 'Correct'], [0.8, 'Bonne humeur'], [Infinity, 'Excellent']];
const moodWord = (t) => MOODS.find(([max]) => t < max)[1];

// Rampe rouge → orange → ambre → vert, interpolée en teinte (TSL) pour éviter les tons olive (design D3)
const RAMP = [[2, 72, 50], [30, 82, 52], [44, 82, 50], [150, 50, 38]];
function rampHsl(t) {
  const x = Math.min(1, Math.max(0, t)) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(x));
  const u = x - i;
  return RAMP[i].map((value, j) => value + (RAMP[i + 1][j] - value) * u);
}
const moodColor = (t, alpha = 1) => {
  const [h, s, l] = rampHsl(t);
  return `hsl(${h.toFixed(1)} ${s.toFixed(1)}% ${l.toFixed(1)}% / ${alpha})`;
};
const moodTextColor = (t) => { const [h, s] = rampHsl(t); return `hsl(${h.toFixed(1)} ${s.toFixed(1)}% 28%)`; };
const SVG_NS = 'http://www.w3.org/2000/svg';
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Jauge : demi-cercle de centre (86, 88) et de rayon 72, de 1 (à gauche) à X (à droite)
const GAUGE = { cx: 86, cy: 88, r: 72, width: 14 };
const gaugePoint = (t) => {
  const angle = Math.PI * (1 - t);
  return [GAUGE.cx + GAUGE.r * Math.cos(angle), GAUGE.cy - GAUGE.r * Math.sin(angle)];
};
const gaugeArc = (t0, t1) => {
  const [x0, y0] = gaugePoint(t0);
  const [x1, y1] = gaugePoint(t1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${GAUGE.r} ${GAUGE.r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};
const svg = (tag, attributes) => {
  const element = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
};

let lastGauge = null; // { scale, average } affichés, pour n'animer que si la moyenne change
let gaugeAnimation = 0;

function drawGauge(scale, value) {
  const t = (value - 1) / (scale - 1);
  const gap = 0.006;
  const parts = [];
  for (let i = 0; i < scale - 1; i++) {
    const t0 = i / (scale - 1) + gap;
    const t1 = (i + 1) / (scale - 1) - gap;
    const middle = (i + 0.5) / (scale - 1);
    parts.push(svg('path', { d: gaugeArc(t0, t1), stroke: moodColor(middle, 0.22), 'stroke-width': GAUGE.width, fill: 'none' }));
    if (t > t0) parts.push(svg('path', { d: gaugeArc(t0, Math.min(t1, t)), stroke: moodColor(middle), 'stroke-width': GAUGE.width, fill: 'none', class: 'jauge-plein' }));
  }
  const [x, y] = gaugePoint(t);
  parts.push(svg('circle', { cx: x.toFixed(2), cy: y.toFixed(2), r: 8, fill: '#ffffff', stroke: moodColor(t), 'stroke-width': 4, class: 'jauge-curseur' }));
  for (const [label, at] of [['1', 0], [String(scale), 1]]) {
    const text = svg('text', { x: gaugePoint(at)[0], y: GAUGE.cy + 8, 'text-anchor': 'middle', class: 'jauge-borne' });
    text.textContent = label;
    parts.push(text);
  }
  $('resultats-arc').replaceChildren(...parts);
}

function renderGauge(scale, average) {
  if (lastGauge && lastGauge.scale === scale && lastGauge.average === average) return;
  const from = lastGauge && lastGauge.scale === scale ? lastGauge.average : 1;
  lastGauge = { scale, average };
  cancelAnimationFrame(gaugeAnimation);
  if (reduceMotion()) { drawGauge(scale, average); return; }
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min(1, (now - start) / 700);
    drawGauge(scale, from + (average - from) * (1 - (1 - progress) ** 3));
    if (progress < 1) gaugeAnimation = requestAnimationFrame(step);
  };
  drawGauge(scale, from);
  gaugeAnimation = requestAnimationFrame(step);
}

// Visage dont la bouche sourit plus ou moins selon t
function moodFace(t) {
  const k = (t - 0.5) * 2;
  const face = svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true', class: 'humeur-visage' });
  const eyeHeight = 7 - Math.max(0, k) * 2;
  const mouthY = 64 - k * 4;
  face.append(
    svg('circle', { cx: 50, cy: 50, r: 48, fill: moodColor(t) }),
    svg('ellipse', { cx: 35, cy: 40, rx: 5.5, ry: eyeHeight, fill: '#ffffff' }),
    svg('ellipse', { cx: 65, cy: 40, rx: 5.5, ry: eyeHeight, fill: '#ffffff' }),
    svg('path', { d: `M30 ${mouthY} Q50 ${64 + k * 18} 70 ${mouthY}`, fill: 'none', stroke: '#ffffff', 'stroke-width': 6, 'stroke-linecap': 'round' }),
  );
  return face;
}

function renderMood(t) {
  const mood = $('resultats-humeur');
  mood.style.background = moodColor(t, 0.14);
  mood.style.color = moodTextColor(t);
  mood.replaceChildren(moodFace(t), document.createTextNode(moodWord(t)));
}

function renderTrend(results) {
  const trend = $('resultats-tendance');
  const previous = results.previous;
  trend.hidden = !previous || previous.average === null;
  if (trend.hidden) return;
  // Écart entre les moyennes affichées (arrondies à une décimale), pour que le calcul se vérifie à l'œil : 0,0 = stable (design D2)
  const delta = (Math.round(results.average * 10) - Math.round(previous.average * 10)) / 10;
  const direction = delta > 0 ? 'hausse' : delta < 0 ? 'baisse' : 'stable';
  trend.className = `tendance tendance-${direction}`;
  trend.textContent = delta > 0 ? `▲ +${formatAverage(delta)}` : delta < 0 ? `▼ −${formatAverage(-delta)}` : '= stable';
  const detail = `par rapport à ${previous.label} (${formatAverage(previous.average)})`;
  trend.title = detail;
  trend.setAttribute('aria-label', `${direction === 'stable' ? 'Stable' : `${direction === 'hausse' ? 'Hausse' : 'Baisse'} de ${formatAverage(Math.abs(delta))}`} ${detail}`);
}

const TOKENS_MAX = 5;
let lastDistribution = '';

function renderTokens(distribution) {
  const key = distribution.join(',');
  if (key === lastDistribution) return; // pas de nouvelle animation si rien n'a changé
  lastDistribution = key;
  const scale = distribution.length;
  const items = distribution.map((count, index) => {
    const t = index / (scale - 1);
    const item = document.createElement('li');
    const label = Object.assign(document.createElement('span'), {
      className: 'visuellement-cache',
      textContent: `note ${index + 1} : ${plural(count, 'vote', 'votes')}`,
    });
    const stack = Object.assign(document.createElement('span'), { className: 'jetons-pile' });
    if (!count) {
      stack.append(Object.assign(document.createElement('span'), { className: 'jeton-vide' }));
    } else {
      const shown = count > TOKENS_MAX ? TOKENS_MAX - 1 : count;
      for (let k = 0; k < shown; k++) {
        const token = Object.assign(document.createElement('span'), { className: 'jeton' });
        token.style.background = moodColor(t);
        token.style.animationDelay = `${index * 40 + k * 60}ms`;
        stack.append(token);
      }
      if (count > shown) stack.append(Object.assign(document.createElement('span'), { className: 'jeton-plus', textContent: `+${count - shown}` }));
    }
    const value = Object.assign(document.createElement('span'), { className: 'jetons-note', textContent: String(index + 1) });
    stack.setAttribute('aria-hidden', 'true');
    value.setAttribute('aria-hidden', 'true');
    item.append(label, stack, value);
    return item;
  });
  $('resultats-jetons').replaceChildren(...items);
}

// Votants (jamais leurs notes) : deux lignes au plus, le reste résumé par « et N autres »
function renderVoters(element, voters) {
  const shown = [];
  let length = 0;
  for (const pseudo of voters) {
    if (shown.length && length + pseudo.length + 2 > VOTANTS_MAX_CARACTERES) break;
    shown.push(pseudo);
    length += pseudo.length + 2;
  }
  const others = voters.length - shown.length;
  element.textContent = `Ont voté : ${shown.join(', ')}${others ? ` et ${plural(others, 'autre', 'autres')}` : ''}`;
  element.title = others ? voters.join(', ') : '';
}

function renderConversion(element, convertedCount) {
  element.hidden = convertedCount === 0;
  element.textContent = convertedCount === 1
    ? '1 note convertie depuis une autre échelle'
    : `${convertedCount} notes converties depuis une autre échelle`;
}

// États exclusifs : aucun vote ; sprint en cours, ouvert (change cloture-sprint, D4) ; sprint clos sous le seuil
// d'anonymat (change seuil-anonymat-resultats, D2) ; résultats. Les deux états intermédiaires partagent #resultats-attente.
function renderResults(results) {
  const state = results.votes === 0 ? 'vide' : !results.closed ? 'en-cours' : results.masked ? 'insuffisant' : 'resultats';
  const waiting = state === 'en-cours' || state === 'insuffisant';
  $('resultats-vide').hidden = state !== 'vide';
  $('resultats-attente').hidden = !waiting;
  $('resultats-contenu').hidden = state !== 'resultats';
  $('resultats-votants').hidden = state !== 'resultats';

  if (state !== 'resultats') {
    // Au passage du seuil, la jauge repart de 1 et les jetons retombent (design D3)
    lastGauge = null;
    lastDistribution = '';
    if (state === 'vide') {
      showEmptyResults('Aucun vote enregistré pour ce sprint.');
    } else {
      const votes = plural(results.votes, 'vote', 'votes');
      $('resultats-attente-message').textContent = state === 'en-cours'
        ? `${votes} pour l'instant. Les résultats s'afficheront à la clôture du sprint, à partir de ${ANONYMITY_MIN} votes.`
        : `Sprint clos avec ${votes} : résultats non affichés (${ANONYMITY_MIN} votes minimum).`;
      renderVoters($('resultats-attente-votants'), results.voters);
      renderConversion($('resultats-attente-conversion'), results.convertedCount);
    }
    return;
  }

  const t = (results.average - 1) / (results.scale - 1);
  $('resultats-moyenne').textContent = formatAverage(results.average);
  $('resultats-sur').textContent = `sur ${results.scale}`;
  $('resultats-votes').textContent = plural(results.votes, 'vote', 'votes');
  renderConversion($('resultats-conversion'), results.convertedCount);

  renderGauge(results.scale, results.average);
  renderMood(t);
  renderTrend(results);
  renderTokens(results.distribution);
  renderVoters($('resultats-votants'), results.voters);
}

// --- Actions -----------------------------------------------------------------

$('form-connexion').addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = $('connexion-message');
  const pseudo = $('connexion-pseudo').value.trim();
  const teamInput = $('connexion-equipe').value.trim();
  if (!pseudo) {
    showMessage(message, 'Le pseudo est obligatoire.', 'erreur');
    $('connexion-pseudo').focus();
    return;
  }
  if (!teamInput) {
    showMessage(message, "Le nom d'équipe est obligatoire.", 'erreur');
    $('connexion-equipe').focus();
    return;
  }
  await run(message, async () => {
    const team = await store.joinTeam(teamInput);
    session = { pseudo, team: team.name, role: $('connexion-animateur').checked ? 'animateur' : 'membre' };
    writeSession(session);
    clearMessages();
    await refresh();
  });
});

$('bouton-deconnexion').addEventListener('click', () => {
  session = null;
  state = null;
  selectedSprint = null;
  writeSession(null);
  clearMessages();
  renderLogin();
});

$('form-echelle').addEventListener('submit', async (event) => {
  event.preventDefault();
  const value = $('echelle-valeur').value;
  await run($('pilotage-message'), async () => {
    const team = await store.setScale(session.team, value);
    await refresh();
    showMessage($('pilotage-message'), `Échelle enregistrée : de 1 à ${team.scale}.`, 'succes');
  });
});

$('form-sprint').addEventListener('submit', async (event) => {
  event.preventDefault();
  await run($('pilotage-message'), async () => {
    const sprint = await store.openSprint(session.team, $('sprint-libelle').value);
    selectedSprint = null; // retour au sprint en cours dans les Résultats
    $('sprint-libelle').value = '';
    showMessage($('ressenti-message'), '');
    await refresh();
    showMessage($('pilotage-message'), sprint.closed
      ? `« ${sprint.closed} » est clos et « ${sprint.label} » est le sprint en cours.`
      : `« ${sprint.label} » est le sprint en cours.`, 'succes');
  });
});

// Clôture du sprint en cours, après confirmation : définitive (change cloture-sprint, D5)
$('bouton-cloture').addEventListener('click', async () => {
  if (!state.sprint || state.sprint.closed) return;
  await run($('pilotage-message'), async () => {
    const label = state.sprint.label;
    const { votes } = await store.getSprintResults(session.team, label);
    const consequence = votes < ANONYMITY_MIN
      ? `Avec ${plural(votes, 'vote', 'votes')}, les résultats ne seront jamais affichés (${ANONYMITY_MIN} votes minimum).`
      : 'Les votes seront figés et les résultats affichés.';
    if (!window.confirm(`Clore « ${label} » ? ${consequence} Cette action est définitive.`)) return;
    const closed = await store.closeSprint(session.team);
    selectedSprint = null; // les Résultats montrent le sprint qui vient d'être clos
    showMessage($('ressenti-message'), '');
    await refresh();
    showMessage($('pilotage-message'), `« ${closed.label} » est clos.`, 'succes');
  });
});

$('form-commentaire').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!state.sprint) return;
  await run($('pilotage-message'), async () => {
    const result = await store.setComment(session.team, state.sprint.label, $('commentaire-texte').value);
    await refresh();
    showMessage($('pilotage-message'), result.comment ? 'Commentaire enregistré.' : 'Commentaire effacé.', 'succes');
  });
});

$('form-ressenti').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!state.sprint) return;
  const checked = $('form-ressenti').querySelector('input[name="note"]:checked');
  await run($('ressenti-message'), async () => {
    const feeling = await store.saveFeeling(session.team, state.sprint.label, session.pseudo, checked ? checked.value : undefined);
    await refresh();
    showMessage($('ressenti-message'), `Merci ! Ressenti enregistré : ${feeling.note} sur ${feeling.scale}.`, 'succes');
    $('ressenti-actuel').hidden = true;
  });
});

// --- Démarrage ---------------------------------------------------------------

$('resultats-sprint').addEventListener('change', async (event) => {
  selectedSprint = event.target.value;
  await refreshResults();
});

// Un vote enregistré dans un autre onglet du même navigateur met à jour les Résultats (design D6).
// Seuls les Résultats sont rafraîchis, pour ne pas écraser une saisie en cours dans cet onglet, sauf si le sprint
// en cours a changé ou vient d'être clos : la vue entière est alors redessinée (change cloture-sprint, D7).
async function onStorageChange() {
  const next = await store.getTeamState(session.team, session.pseudo);
  const sprintKey = (s) => (s ? `${s.label}|${s.closed}` : '');
  if (!state || sprintKey(next.sprint) !== sprintKey(state.sprint)) {
    await refresh();
  } else {
    await refreshResults();
  }
}

window.addEventListener('storage', (event) => {
  if (event.key === DATA_KEY && session) onStorageChange().catch((error) => console.error(error));
});

document.documentElement.setAttribute('data-app-prete', '');
$('echelle-valeur').min = String(SCALE_MIN);
$('echelle-valeur').max = String(SCALE_MAX);
$('sprint-libelle').maxLength = SPRINT_LABEL_MAX;
$('commentaire-texte').maxLength = COMMENT_MAX;
$('commentaire-texte').addEventListener('input', updateCounter);

if (session) {
  refresh().catch(() => {
    // Session pointant vers une équipe introuvable (données effacées) : retour à la connexion.
    writeSession(null);
    session = null;
    renderLogin();
  });
} else {
  renderLogin();
}
