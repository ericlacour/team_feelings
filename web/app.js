// Interface — voir design.md, décision D4. Tout accès aux données passe par store.js.
// ?v= : même numéro de version que dans index.html (évite un store.js ancien resté en cache).
import { createStore, createMemoryStorage, SCALE_MIN, SCALE_MAX, SPRINT_LABEL_MAX, COMMENT_MAX } from './store.js?v=4';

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

// --- Messages ----------------------------------------------------------------

function showMessage(element, text, kind = '') {
  element.textContent = text;
  element.classList.remove('erreur', 'succes');
  if (kind) element.classList.add(kind);
}

function clearMessages() {
  for (const id of ['connexion-message', 'echelle-message', 'sprint-message', 'commentaire-message', 'ressenti-message']) {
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
  }

  // Sprint en cours et ressenti (tous les rôles)
  $('titre-ressenti').textContent = sprint ? sprint.label : 'Aucun sprint';
  $('aucun-sprint').hidden = Boolean(sprint);
  $('aucun-sprint').textContent = isAnimator
    ? "Aucun sprint n'est ouvert pour le moment. Ouvrez un sprint dans le bloc Pilotage ci-dessus."
    : "Aucun sprint n'est ouvert pour le moment. Attendez que l'animateur ouvre le sprint.";
  $('form-ressenti').hidden = !sprint;

  const comment = sprint ? sprint.comment : '';
  $('commentaire-lecture').hidden = isAnimator || !comment;
  $('commentaire-lecture-texte').textContent = comment;

  if (sprint) {
    const mine = sprint.myFeeling;
    const preselect = mine && mine.scale === state.scale ? mine.note : null;
    renderNotes(state.scale, preselect);
    $('ressenti-actuel').hidden = !mine;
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
  writeSession(null);
  clearMessages();
  renderLogin();
});

$('form-echelle').addEventListener('submit', async (event) => {
  event.preventDefault();
  const value = $('echelle-valeur').value;
  await run($('echelle-message'), async () => {
    const team = await store.setScale(session.team, value);
    await refresh();
    showMessage($('echelle-message'), `Échelle enregistrée : de 1 à ${team.scale}.`, 'succes');
  });
});

$('form-sprint').addEventListener('submit', async (event) => {
  event.preventDefault();
  await run($('sprint-message'), async () => {
    const sprint = await store.openSprint(session.team, $('sprint-libelle').value);
    $('sprint-libelle').value = '';
    showMessage($('ressenti-message'), '');
    showMessage($('commentaire-message'), '');
    await refresh();
    showMessage($('sprint-message'), `« ${sprint.label} » est le sprint en cours.`, 'succes');
  });
});

$('form-commentaire').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!state.sprint) return;
  await run($('commentaire-message'), async () => {
    const result = await store.setComment(session.team, state.sprint.label, $('commentaire-texte').value);
    await refresh();
    showMessage($('commentaire-message'), result.comment ? 'Commentaire enregistré.' : 'Commentaire effacé.', 'succes');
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
  });
});

// --- Démarrage ---------------------------------------------------------------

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
