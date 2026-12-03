# Design

## Context

Voir `proposal.md` (Why) et la spec `resultats-sprint`. État actuel observé :
- `web/store.js` stocke les sprints dans `team.sprints` (clé = libellé normalisé), chaque ressenti avec `note` et `scale` ; aucune date d'ouverture n'est enregistrée et aucune opération ne lit les ressentis des autres pseudos (`getTeamState` ne renvoie que celui du pseudo connecté).
- `web/index.html` : grille deux colonnes à partir de 960 px — carte « Sprint en cours » à gauche, bandeau « Pilotage » à droite. À 1366 × 600 avec messages, la colonne Pilotage descend à ~526 px et la carte Sprint à ~426 px : la colonne gauche dispose donc d'environ 110 px libres, insuffisants pour un bloc Résultats placé dessous.
- Le parcours e2e mesure déjà l'absence de défilement à 1366 × 600.

## Goals / Non-Goals

**Goals:**
- Un calcul des résultats unique, dans `store.js`, testable sans navigateur et transposable tel quel dans le webservice Java.
- Ne jamais transmettre à l'interface l'association pseudo → note.
- Garder l'écran animateur sans défilement à 1366 × 600.

**Non-Goals:**
- Synchronisation entre navigateurs ou postes différents (impossible sans serveur).
- Protection forte de l'anonymat quand très peu de personnes ont voté (voir Risks).

## Decisions

### D1 : Deux nouvelles opérations dans `store.js`

| Opération | Renvoie | Future route REST |
|---|---|---|
| `listSprints(team)` | `[{ label, current }]`, du plus récent au plus ancien | `GET /teams/{name}/sprints` |
| `getSprintResults(team, label)` | `{ label, scale, votes, average, distribution, voters, convertedCount }` | `GET /teams/{name}/sprints/{label}/results` |

- `average` : nombre (non arrondi) ou `null` sans vote ; l'arrondi et la virgule relèvent de l'affichage.
- `distribution` : tableau de longueur `scale`, `distribution[i]` = nombre de votes pour la note `i + 1`.
- `voters` : pseudos triés avec `localeCompare(…, 'fr', { sensitivity: 'base' })`, sans les notes. C'est la seule donnée nominative renvoyée.
- Toujours calculé sur l'échelle actuelle de l'équipe, y compris pour un sprint passé.

- *Alternative écartée* : renvoyer la liste brute des ressentis et calculer dans `app.js`. Plus simple, mais l'association pseudo → note arriverait dans l'interface, contraire à l'exigence « Liste des votants sans leurs notes ».

### D2 : Conversion linéaire

`convertie = 1 + (note − 1) × (X − 1) / (ancienne − 1)`. Elle préserve les extrêmes (1 → 1, max → max), contrairement à une simple règle de trois (`note × X / ancienne`, qui ferait de 1 sur 5 un 2 sur 10). La répartition utilise `Math.round(convertie)` (demi supérieur), la moyenne la valeur exacte. Les échelles valent toujours au moins 3, donc pas de division par zéro.

### D3 : Ordre des sprints

`openSprint` enregistre `openedAt` (horodatage ISO, horloge injectable comme pour `saveFeeling`) à la création d'un sprint, et le met à jour lorsqu'un sprint existant est rouvert, pour qu'il remonte en tête. Les sprints créés avant ce change n'ont pas de date : ils sont classés après les autres, dans leur ordre d'insertion (inverse), ce qui reste cohérent pour des données de prototype.

### D4 : Mise en page — Résultats sous la carte du sprint, carte du sprint resserrée

Pour tenir dans 600 px, la grille passe à deux colonnes par zones :
- colonne gauche : carte « Sprint en cours » puis bloc « Résultats » ;
- colonne droite : bandeau « Pilotage ».

Le bloc Résultats est une carte compacte en deux parties côte à côte : à gauche la rubrique « Résultats », le sélecteur de sprint, la moyenne en grand (« 3,8 sur 5 »), le nombre de votes et la mention de conversion ; à droite un histogramme vertical de X barres (hauteur max 56 px, effectif au-dessus de chaque barre, note en dessous). Les votants occupent une ligne en 12 px sous l'ensemble. Hauteur visée : ≤ 160 px.

Pour libérer la place dans la colonne gauche, la carte « Sprint en cours » est resserrée : la note actuelle et le message de confirmation sont fusionnés sur une seule ligne à côté du bouton « Valider mon ressenti » (gain ≈ 80 px). Hauteur visée de la carte : ≤ 300 px avec message.

Sur petit écran (une colonne), l'ordre est : Sprint en cours, Résultats, Pilotage. L'exigence de non-défilement sur téléphone ne porte que sur la carte du sprint, qui reste en premier.

- *Alternative écartée* : Résultats dans un onglet du bandeau Pilotage. Plus compact, mais les résultats ne seraient plus visibles en permanence (choix de l'utilisateur).
- *Alternative écartée* : histogramme horizontal (une ligne par note) : jusqu'à 10 lignes, trop haut.

### D5 : Histogramme en HTML/CSS accessible

Barres en `div` dont la hauteur est proportionnelle au plus grand effectif ; couleur Cavalier, barre de la note la plus fréquente en Violine. L'ensemble est une liste (`<ol>`) avec, pour chaque note, un texte accessible « note 4 : 2 votes » ; un résumé textuel (« Moyenne 3,8 sur 5, 6 votes ») précède le graphique pour les lecteurs d'écran. Pas de bibliothèque de graphiques (aucune dépendance, cohérent avec le prototype).

### D6 : Mise à jour continue

`app.js` recalcule les résultats après chaque action qui les modifie (vote, échelle, ouverture de sprint) et écoute l'événement `storage` de `window`, déclenché quand un autre onglet modifie la clé `team_feelings.v1` : la vue est alors rafraîchie. Le sprint choisi dans le sélecteur est conservé lors d'un rafraîchissement, sauf à l'ouverture d'un nouveau sprint (retour au sprint en cours).

## Risks / Trade-offs

- [Anonymat faible avec 1 ou 2 votants : la moyenne révèle la note] → Accepté à ce stade (rôle animateur de confiance, rôle déclaratif) ; à reconsidérer lors de la migration (seuil d'affichage minimal).
- [Liste de votants longue dans une grande équipe] → Affichée en 12 px sur deux lignes au plus, la suite étant résumée par « et N autres » avec la liste complète en infobulle (`title`).
- [Hauteur : marge réduite sous 600 px avec la police Aptos] → Le test e2e mesure la hauteur réelle avec le cas le plus chargé (échelle 10, 200 caractères, messages, 6 votants) et la marge est reportée dans le rapport.
- [Changement de la carte Sprint en cours (note actuelle et message fusionnés)] → Même information, présentée sur une ligne ; les tests existants sur le texte « Votre note actuelle : … » et le message de confirmation restent valables.
