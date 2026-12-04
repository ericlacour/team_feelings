/** Textes de l'interface, en français, repris de `web/index.html` et `web/app.js`. */

const plural = (count: number, singular: string, pluralForm: string): string =>
  `${count} ${count > 1 ? pluralForm : singular}`;

export const MESSAGES = {
  appTitle: 'Ressenti d’équipe',
  login: {
    title: 'Comment s’est passé',
    titleAccent: 'ce sprint ?',
    subtitle: 'Identifiez-vous avec un simple pseudo pour partager votre ressenti.',
    pseudo: 'Pseudo',
    pseudoPlaceholder: 'Ex. Alice',
    team: 'Équipe',
    teamPlaceholder: 'Ex. Licorne',
    animator: 'Je suis l’animateur',
    submit: 'Se connecter',
    pseudoRequired: 'Le pseudo est obligatoire.',
    teamRequired: 'Le nom d’équipe est obligatoire.',
    shared: 'Les données de l’équipe sont partagées entre tous ses postes.',
  },
  bar: {
    team: (name: string) => `Équipe ${name}`,
    animator: 'Animateur',
    member: 'Membre',
    logout: 'Se déconnecter',
    connectionLost: 'Connexion perdue, reconnexion en cours…',
  },
  feeling: {
    current: 'Sprint en cours',
    closed: 'Sprint clos',
    none: 'Aucun sprint',
    noSprintAnimator:
      'Aucun sprint n’est ouvert pour le moment. Ouvrez un sprint dans le bloc Pilotage.',
    noSprintMember:
      'Aucun sprint n’est ouvert pour le moment. Attendez que l’animateur ouvre le sprint.',
    commentLabel: 'Le mot de l’animateur',
    legend: 'Mon ressenti sur ce sprint',
    noteLabel: (note: number, scale: number) => `${note} sur ${scale}`,
    submit: 'Valider mon ressenti',
    currentNote: (note: number, scale: number) => `Votre note actuelle : ${note} sur ${scale}`,
    saved: (note: number, scale: number) => `Merci ! Ressenti enregistré : ${note} sur ${scale}.`,
    closedFrozen: 'Ce sprint est clos : les votes sont figés.',
    closedMine: (note: number, scale: number) => `Votre note : ${note} sur ${scale}.`,
    closedNextAnimator: 'Ouvrez le prochain sprint dans le bloc Pilotage.',
    closedNextMember: 'Attendez que l’animateur ouvre le prochain sprint.',
  },
  pilotage: {
    title: 'Pilotage',
    scaleLabel: 'Échelle : de 1 à',
    save: 'Enregistrer',
    openLabel: 'Ouvrir un sprint',
    openPlaceholder: 'Ex. Sprint 12',
    open: 'Ouvrir',
    close: 'Clore le sprint',
    commentLabel: 'Commentaire global du sprint',
    commentPlaceholder: 'Votre synthèse du sprint pour l’équipe',
    commentPlaceholderNoSprint: 'Ouvrez d’abord un sprint pour saisir un commentaire.',
    remaining: (n: number) => `${n} caractère${n > 1 ? 's' : ''} restant${n > 1 ? 's' : ''}`,
    scaleSaved: (scale: number) => `Échelle enregistrée : de 1 à ${scale}.`,
    opened: (label: string) => `« ${label} » est le sprint en cours.`,
    openedClosing: (closed: string, label: string) =>
      `« ${closed} » est clos et « ${label} » est le sprint en cours.`,
    closedDone: (label: string) => `« ${label} » est clos.`,
    commentSaved: 'Commentaire enregistré.',
    commentCleared: 'Commentaire effacé.',
    confirmClose: (label: string, votes: number, threshold: number) =>
      `Clore « ${label} » ? ${
        votes < threshold
          ? `Avec ${plural(votes, 'vote', 'votes')}, les résultats ne seront jamais affichés (${threshold} votes minimum).`
          : 'Les votes seront figés et les résultats affichés.'
      } Cette action est définitive.`,
  },
  results: {
    title: 'Résultats',
    sprintSelect: 'Sprint consulté',
    option: (label: string, current: boolean, closed: boolean) =>
      current ? `${label} (${closed ? 'clos' : 'en cours'})` : label,
    noSprint: 'Aucun sprint n’a encore été ouvert.',
    noVote: 'Aucun vote enregistré pour ce sprint.',
    waitingOpen: (votes: number, threshold: number) =>
      `${plural(votes, 'vote', 'votes')} pour l'instant. Les résultats s'afficheront à la clôture du sprint, à partir de ${threshold} votes.`,
    waitingMasked: (votes: number, threshold: number) =>
      `Sprint clos avec ${plural(votes, 'vote', 'votes')} : résultats non affichés (${threshold} votes minimum).`,
    on: (scale: number) => `sur ${scale}`,
    votes: (votes: number) => plural(votes, 'vote', 'votes'),
    converted: (count: number) =>
      count === 1
        ? '1 note convertie depuis une autre échelle'
        : `${count} notes converties depuis une autre échelle`,
    voters: (shown: readonly string[], others: number) =>
      `Ont voté : ${shown.join(', ')}${others ? ` et ${plural(others, 'autre', 'autres')}` : ''}`,
    distribution: 'Répartition des notes',
    tokenLabel: (note: number, count: number) => `note ${note} : ${plural(count, 'vote', 'votes')}`,
  },
  wake: {
    waking: 'Réveil du service…',
    wakingLead: 'Ça peut prendre jusqu’à 2 minutes.',
    unavailable: 'Le service ne répond pas.',
    retry: 'Réessayer',
  },
  errors: {
    unreachable:
      'Le webservice ne répond pas : vérifiez votre connexion, puis réessayez dans un instant.',
    unexpected: 'Une erreur inattendue est survenue.',
  },
} as const;
