# Design

## Context

Voir `proposal.md` (Why) et les deltas des specs `pilotage-sprint`, `ressenti-sprint` et `resultats-sprint`. État actuel observé :
- `web/store.js` : un sprint est `{ label, comment, feelings, openedAt }` ; l'équipe pointe sur `currentSprint`. `openSprint` crée le sprint ou, si le libellé existe, en refait le sprint en cours (date d'ouverture remise à jour). `saveFeeling` vérifie qu'un sprint en cours existe, mais pas que le libellé reçu est celui du sprint en cours. `computeResults` applique le seuil `ANONYMITY_MIN` (`masked`, `missing`).
- `web/app.js` : `renderResults` a trois états (`vide`, `attente` sous le seuil, `resultats`). L'événement `storage` ne rafraîchit que les Résultats, pour ne pas écraser une saisie en cours. Le Pilotage contient trois formulaires (échelle, ouverture de sprint, commentaire) ; l'écran animateur tient sans défilement en 1366 × 600 avec peu de marge.
- `tests/e2e/parcours.mjs` : « Sprint 2 » est vérifié à 1, 2 puis 3 votes (apparition des résultats), puis à 6 votes, sans clôture. `tests/store.test.js` vérifie qu'un libellé existant redevient le sprint en cours.

## Goals / Non-Goals

**Goals:**
- Qu'aucun agrégat d'un sprint ouvert ne quitte la couche données, comme pour le seuil d'anonymat.
- Une clôture explicite, définitive et confirmée, et des votes réellement figés (refus côté données).
- Aucune migration de données : les sprints existants prennent un état cohérent par règle.

**Non-Goals:**
- Annuler une clôture.
- Clôture automatique (date, délai).
- Résultats pour les membres.

## Decisions

### D1 : État « clos » déduit d'une règle, date enregistrée

Un sprint est clos s'il porte `closedAt` (date ISO) **ou** s'il n'est pas le sprint en cours de l'équipe. Comme le sprint en cours ne change que par `openSprint`, qui clôt l'ancien, la règle ne fait que couvrir les données existantes : les anciens sprints, sans `closedAt`, sont clos, et le sprint en cours reste ouvert. Aucune migration n'est nécessaire.

Après une clôture explicite, `currentSprint` continue de pointer sur le sprint clos : les membres voient son libellé, son commentaire et leur note jusqu'à l'ouverture du sprint suivant.

- *Alternative écartée* : un champ `status` migré au chargement. Il faudrait réécrire les données au démarrage pour un résultat identique.

### D2 : Opérations de la couche données

| Opération | Règle |
|---|---|
| `closeSprint(team)` | Clôt le sprint en cours (`closedAt = now`). Erreur si aucun sprint ou s'il est déjà clos. Renvoie `{ label, votes }`. |
| `openSprint(team, label)` | Libellé inconnu : crée le sprint, clôt le sprint en cours s'il est ouvert, en fait le sprint en cours. Libellé du sprint en cours **ouvert** : aucun changement, renvoie le sprint. Tout autre libellé existant : erreur « Le sprint « X » existe déjà et il est clos : choisissez un autre libellé. ». Renvoie `{ label, closed: <libellé clos ou null> }`. |
| `saveFeeling(team, label, …)` | Erreur « Le sprint « X » est clos : les votes ne sont plus modifiables. » si le sprint visé est clos (y compris s'il n'est pas le sprint en cours). |
| `setComment` | Inchangé : autorisé sur un sprint clos. |
| `listSprints` | Chaque entrée porte `closed`. |
| `getTeamState` | `sprint.closed`. |

- Libellé du sprint en cours ouvert accepté sans erreur : un animateur qui retape le même libellé ne doit pas voir une erreur alors que rien n'est rouvert.

### D3 : Résultats d'un sprint ouvert masqués dans `computeResults`

`computeResults(sprint, scale, closed)` ajoute `closed` à l'objet. `average` et `distribution` valent `null` si le sprint est ouvert **ou** sous le seuil. `masked` et `missing` gardent leur sens (seuil d'anonymat). `votes`, `voters`, `convertedCount` sont toujours renvoyés.

| Sprint | Votes | `average` / `distribution` | État dans le bloc |
|---|---|---|---|
| ouvert ou clos | 0 | `null` | `vide` |
| ouvert | ≥ 1 | `null` | `en-cours` |
| clos | 1 ou 2 | `null` | `insuffisant` |
| clos | ≥ 3 | valeurs | `resultats` |

Le sprint précédent utilisé pour la tendance n'est jamais le sprint en cours, il est donc toujours clos : la tendance n'apparaît qu'entre deux sprints clos au seuil, sans code supplémentaire.

### D4 : Bloc Résultats

Le conteneur `#resultats-attente` sert aux états `en-cours` et `insuffisant`, avec deux messages :
- `en-cours` : « 2 votes pour l'instant. Les résultats s'afficheront à la clôture du sprint, à partir de 3 votes. »
- `insuffisant` : « Sprint clos avec 2 votes : résultats non affichés (3 votes minimum). »

Les votants et la mention de conversion restent affichés dans les deux cas. Dans la liste des sprints, seul le sprint en cours ouvert porte « (en cours) » ; un sprint en cours clos porte « (clos) ».

L'animation (D3 du change `seuil-anonymat-resultats`) est conservée : à la clôture, la jauge se remplit et les jetons tombent, ce qui marque l'apparition des résultats.

### D5 : Bouton « Clore le sprint » et confirmation

Le bouton, secondaire, se place sur la ligne du libellé « Ouvrir un sprint », aligné à droite : il n'ajoute aucune hauteur au Pilotage, condition du non-défilement en 1366 × 600. Il est désactivé sans sprint ou si le sprint en cours est clos.

La confirmation utilise `window.confirm` (prototype ; Playwright l'accepte via l'événement `dialog`) :
- « Clore « Sprint 12 » ? Les votes seront figés et les résultats affichés. Cette action est définitive. »
- sous 3 votes, la deuxième phrase devient « Avec 2 votes, les résultats ne seront jamais affichés (3 votes minimum). »

Messages du Pilotage : « « Sprint 12 » est clos. » à la clôture ; « « Sprint 12 » est clos et « Sprint 13 » est le sprint en cours. » à l'ouverture d'un sprint qui en clôt un autre.

### D6 : Bloc de saisie sur un sprint clos

Le surtitre « Sprint en cours » devient « Sprint clos » et le formulaire de note est masqué. Un message indique « Ce sprint est clos : les votes sont figés. » suivi de « Votre note : 4 sur 5. » si la personne a voté, puis « Attendez que l'animateur ouvre le prochain sprint. » (membre) ou « Ouvrez le prochain sprint dans le bloc Pilotage. » (animateur). Le commentaire reste affiché aux membres.

### D7 : Rafraîchissement entre onglets

L'événement `storage` rafraîchit toujours les Résultats. Il appelle en plus `refresh()` complet quand l'état clos du sprint en cours ou le sprint en cours lui-même a changé : le membre resté sur l'écran de saisie voit la clôture sans recharger. Une saisie en cours est alors perdue, ce qui est voulu puisqu'elle ne peut plus être enregistrée. Si le membre valide avant ce rafraîchissement, le refus de la couche données (D2) s'affiche.

## Risks / Trade-offs

- [Clôture par erreur, sans retour possible] → Confirmation explicite ; en dernier recours, l'animateur ouvre un nouveau sprint (« Sprint 12 bis ») et les membres revotent.
- [L'animateur voit en direct qui a voté] → Accepté : la liste ne révèle aucune note et sert à relancer les retardataires.
- [Avec exactement 3 votes dont le sien, l'animateur connaît la somme des deux autres] → Inchangé, accepté au change `seuil-anonymat-resultats`.
- [Le rôle animateur est déclaratif : un membre peut se connecter comme animateur et clore le sprint] → Limite connue du prototype (spec `connexion`) ; à traiter avec l'authentification du webservice.
- [Réouverture d'un libellé refusée : changement de comportement visible] → Message explicite proposant un autre libellé.

## Migration Plan

Aucune donnée à migrer (D1). Retour arrière : supprimer la condition « ouvert » dans `computeResults` et `saveFeeling` ; les `closedAt` enregistrés sont alors ignorés.
