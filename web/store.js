// Couche données — voir design.md, décisions D2 et D3.
// Toutes les opérations sont asynchrones pour préfigurer le futur webservice Java :
// seul ce module changera lors de la migration (appels HTTP au lieu de localStorage).

export const DATA_KEY = 'team_feelings.v1';
export const SCALE_MIN = 3;
export const SCALE_MAX = 10;
export const DEFAULT_SCALE = 5;
export const SPRINT_LABEL_MAX = 30;
export const COMMENT_MAX = 200;
export const ANONYMITY_MIN = 3; // nombre de votes à partir duquel les résultats d'un sprint sont visibles

/** Clé de comparaison : sans espaces en début/fin et sans tenir compte de la casse. */
export function normalize(value) {
  return String(value ?? '').trim().toLocaleLowerCase('fr');
}

function clean(value) {
  return String(value ?? '').trim();
}

/**
 * Convertit une note d'une échelle à une autre de façon linéaire, en conservant les extrêmes
 * (1 → 1, maximum → maximum). Exemple : 4 sur 5 → 7,75 sur 10.
 */
export function convertNote(note, fromScale, toScale) {
  if (fromScale === toScale) return note;
  return 1 + ((note - 1) * (toScale - 1)) / (fromScale - 1);
}

/**
 * Sprints d'une équipe, du plus récemment ouvert au plus ancien.
 * Les sprints sans date (créés avant l'enregistrement de openedAt) sont placés à la fin.
 */
function sortedSprints(team) {
  const entries = Object.entries(team.sprints).map(([key, sprint], index) => ({ key, sprint, index }));
  entries.sort((a, b) => {
    const da = a.sprint.openedAt ?? '';
    const db = b.sprint.openedAt ?? '';
    if (da !== db) return da < db ? 1 : -1;
    return b.index - a.index;
  });
  return entries;
}

/**
 * Un sprint est clos s'il porte une date de clôture ou s'il n'est pas le sprint en cours (change cloture-sprint, D1) :
 * ouvrir un sprint clôt le précédent, et les sprints antérieurs à la clôture, sans closedAt, sont clos par cette règle.
 */
function isClosed(team, key) {
  return Boolean(team.sprints[key]?.closedAt) || key !== team.currentSprint;
}

/** Agrégats d'un sprint sur l'échelle donnée, sans jamais associer un pseudo à sa note. */
function computeResults(sprint, scale, closed) {
  const distribution = new Array(scale).fill(0);
  const voters = [];
  let total = 0;
  let convertedCount = 0;
  for (const feeling of Object.values(sprint.feelings)) {
    const value = convertNote(feeling.note, feeling.scale, scale);
    if (feeling.scale !== scale) convertedCount += 1;
    total += value;
    distribution[Math.min(scale, Math.max(1, Math.round(value))) - 1] += 1;
    voters.push(feeling.pseudo);
  }
  voters.sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
  const votes = voters.length;
  // Seuil d'anonymat (change seuil-anonymat-resultats, D1) : sous ANONYMITY_MIN votes, ni moyenne ni répartition
  // ne quittent la couche données, pour ne pas révéler de note individuelle.
  const masked = votes < ANONYMITY_MIN;
  // Clôture (change cloture-sprint, D3) : rien de chiffré ne sort tant que le sprint est ouvert, sinon
  // l'écart entre deux affichages successifs révélerait la note du dernier votant.
  const hidden = masked || !closed;
  return {
    label: sprint.label,
    scale,
    closed,
    votes,
    average: hidden ? null : total / votes,
    distribution: hidden ? null : distribution,
    voters,
    convertedCount,
    masked,
    missing: Math.max(0, ANONYMITY_MIN - votes),
  };
}

/** Erreur métier : son message est destiné à être affiché tel quel. */
export class StoreError extends Error {
  constructor(message) {
    super(message);
    this.name = 'StoreError';
  }
}

/** Stockage en mémoire, compatible avec l'interface de localStorage (utile pour les tests). */
export function createMemoryStorage() {
  const items = new Map();
  return {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => { items.set(key, String(value)); },
    removeItem: (key) => { items.delete(key); },
  };
}

/**
 * @param {{getItem(k:string):string|null, setItem(k:string,v:string):void}} storage
 * @param {{now?: () => Date}} [options]
 */
export function createStore(storage, { now = () => new Date() } = {}) {
  function load() {
    const raw = storage.getItem(DATA_KEY);
    if (!raw) return { teams: {} };
    try {
      const data = JSON.parse(raw);
      return data && typeof data.teams === 'object' ? data : { teams: {} };
    } catch {
      return { teams: {} };
    }
  }

  function save(data) {
    storage.setItem(DATA_KEY, JSON.stringify(data));
  }

  function findTeam(data, teamName) {
    const team = data.teams[normalize(teamName)];
    if (!team) throw new StoreError(`L'équipe « ${clean(teamName)} » n'existe pas.`);
    return team;
  }

  function findSprint(team, sprintLabel) {
    const sprint = team.sprints[normalize(sprintLabel)];
    if (!sprint) throw new StoreError(`Le sprint « ${clean(sprintLabel)} » n'existe pas.`);
    return sprint;
  }

  function teamView(team) {
    return { name: team.name, scale: team.scale };
  }

  return {
    /** Rejoint une équipe, en la créant (échelle par défaut) si elle n'existe pas. */
    async joinTeam(teamName) {
      const name = clean(teamName);
      if (!name) throw new StoreError("Le nom d'équipe est obligatoire.");
      const data = load();
      const key = normalize(name);
      if (!data.teams[key]) {
        data.teams[key] = { name, scale: DEFAULT_SCALE, currentSprint: null, sprints: {} };
        save(data);
      }
      return teamView(data.teams[key]);
    },

    /** Règle la note maximale de l'échelle de l'équipe (entier entre 3 et 10). */
    async setScale(teamName, max) {
      const value = typeof max === 'string' && max.trim() !== '' ? Number(max) : max;
      if (!Number.isInteger(value) || value < SCALE_MIN || value > SCALE_MAX) {
        throw new StoreError(`L'échelle doit être un nombre entier compris entre ${SCALE_MIN} et ${SCALE_MAX}.`);
      }
      const data = load();
      const team = findTeam(data, teamName);
      team.scale = value;
      save(data);
      return teamView(team);
    },

    /**
     * Ouvre un sprint et en fait le sprint en cours, en clôturant le sprint en cours s'il est encore ouvert.
     * Le libellé d'un sprint clos est refusé ; celui du sprint en cours ouvert ne change rien (change cloture-sprint, D2).
     * Renvoie le libellé ouvert et celui du sprint clos au passage (ou null).
     */
    async openSprint(teamName, label) {
      const cleanLabel = clean(label);
      if (!cleanLabel) throw new StoreError('Le libellé du sprint est obligatoire.');
      if (cleanLabel.length > SPRINT_LABEL_MAX) {
        throw new StoreError(`Le libellé du sprint ne doit pas dépasser ${SPRINT_LABEL_MAX} caractères.`);
      }
      const data = load();
      const team = findTeam(data, teamName);
      const key = normalize(cleanLabel);
      const existing = team.sprints[key];
      if (existing) {
        if (isClosed(team, key)) {
          throw new StoreError(`Le sprint « ${existing.label} » existe déjà et il est clos : choisissez un autre libellé.`);
        }
        return { label: existing.label, closed: null };
      }
      let closed = null;
      if (team.currentSprint && !isClosed(team, team.currentSprint)) {
        const current = team.sprints[team.currentSprint];
        current.closedAt = now().toISOString();
        closed = current.label;
      }
      // Date d'ouverture : sert à classer les sprints du plus récent au plus ancien.
      team.sprints[key] = { label: cleanLabel, comment: '', feelings: {}, openedAt: now().toISOString() };
      team.currentSprint = key;
      save(data);
      return { label: cleanLabel, closed };
    },

    /** Clôt le sprint en cours : ses votes sont figés et ses résultats deviennent consultables. */
    async closeSprint(teamName) {
      const data = load();
      const team = findTeam(data, teamName);
      if (!team.currentSprint) throw new StoreError("Aucun sprint n'est ouvert.");
      const sprint = team.sprints[team.currentSprint];
      if (isClosed(team, team.currentSprint)) throw new StoreError(`Le sprint « ${sprint.label} » est déjà clos.`);
      sprint.closedAt = now().toISOString();
      save(data);
      return { label: sprint.label, votes: Object.keys(sprint.feelings).length };
    },

    /** Enregistre le commentaire global d'un sprint (texte vide = commentaire effacé). */
    async setComment(teamName, sprintLabel, text) {
      const comment = String(text ?? '').trim();
      if (comment.length > COMMENT_MAX) {
        throw new StoreError(`Le commentaire ne doit pas dépasser ${COMMENT_MAX} caractères.`);
      }
      const data = load();
      const team = findTeam(data, teamName);
      const sprint = findSprint(team, sprintLabel);
      sprint.comment = comment;
      save(data);
      return { label: sprint.label, comment: sprint.comment };
    },

    /** Enregistre le ressenti d'un pseudo pour un sprint ; remplace sa saisie précédente. */
    async saveFeeling(teamName, sprintLabel, pseudo, note) {
      const cleanPseudo = clean(pseudo);
      if (!cleanPseudo) throw new StoreError('Le pseudo est obligatoire.');
      const data = load();
      const team = findTeam(data, teamName);
      if (!team.currentSprint) {
        throw new StoreError("Aucun sprint n'est ouvert : attendez que l'animateur ouvre le sprint.");
      }
      const sprint = findSprint(team, sprintLabel);
      if (isClosed(team, normalize(sprintLabel))) {
        throw new StoreError(`Le sprint « ${sprint.label} » est clos : les votes ne sont plus modifiables.`);
      }
      const value = typeof note === 'string' && note.trim() !== '' ? Number(note) : note;
      if (value === undefined || value === null || value === '') {
        throw new StoreError('Choisissez une note avant de valider.');
      }
      if (!Number.isInteger(value) || value < 1 || value > team.scale) {
        throw new StoreError(`La note doit être un nombre entier compris entre 1 et ${team.scale}.`);
      }
      const feeling = { pseudo: cleanPseudo, note: value, scale: team.scale, updatedAt: now().toISOString() };
      sprint.feelings[normalize(cleanPseudo)] = feeling;
      save(data);
      return { ...feeling };
    },

    /**
     * Sprints de l'équipe, du plus récemment ouvert au plus ancien.
     * Les sprints sans date (créés avant l'enregistrement de openedAt) sont placés à la fin.
     */
    async listSprints(teamName) {
      const data = load();
      const team = findTeam(data, teamName);
      return sortedSprints(team).map(({ key, sprint }) => ({
        label: sprint.label,
        current: key === team.currentSprint,
        closed: isClosed(team, key),
      }));
    },

    /**
     * Résultats d'un sprint, exprimés sur l'échelle actuelle de l'équipe.
     * Ne renvoie jamais l'association pseudo → note : seulement des agrégats et la liste des votants.
     */
    async getSprintResults(teamName, sprintLabel) {
      const data = load();
      const team = findTeam(data, teamName);
      const sprint = findSprint(team, sprintLabel);
      const key = normalize(sprintLabel);
      // Sprint ouvert juste avant (ordre de listSprints) : sert à la tendance (change jauge-humeur-resultats, D1)
      const order = sortedSprints(team);
      const before = order[order.findIndex((entry) => entry.sprint === sprint) + 1];
      return {
        ...computeResults(sprint, team.scale, isClosed(team, key)),
        previous: before
          ? { label: before.sprint.label, average: computeResults(before.sprint, team.scale, isClosed(team, before.key)).average }
          : null,
      };
    },

    /**
     * État de l'équipe vu par un pseudo : échelle, sprint en cours, commentaire
     * et uniquement le ressenti de ce pseudo (jamais celui des autres).
     */
    async getTeamState(teamName, pseudo) {
      const data = load();
      const team = findTeam(data, teamName);
      const sprint = team.currentSprint ? team.sprints[team.currentSprint] : null;
      const mine = sprint ? sprint.feelings[normalize(pseudo)] : undefined;
      return {
        ...teamView(team),
        sprint: sprint
          ? {
              label: sprint.label,
              comment: sprint.comment,
              closed: isClosed(team, team.currentSprint),
              myFeeling: mine ? { note: mine.note, scale: mine.scale, updatedAt: mine.updatedAt } : null,
            }
          : null,
      };
    },
  };
}
