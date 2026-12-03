# Proposal

## Why

Le bloc « Résultats » de l'animateur (change `resultats-sprint-animateur`) donne la moyenne en chiffre et la répartition en histogramme. C'est exact, mais peu parlant en rétrospective : il faut lire les chiffres pour savoir si le sprint s'est bien passé, et rien ne dit si l'humeur progresse d'un sprint à l'autre. Parmi les deux maquettes présentées, l'utilisateur a retenu la jauge d'humeur (proposition A), complétée par la tendance de la proposition B.

## What Changes

- La moyenne est affichée au centre d'une jauge en demi-cercle de 1 à X, découpée en X − 1 segments colorés du rouge au vert et remplie jusqu'à la moyenne.
- Une pastille d'humeur (visage et mot : « Sprint difficile », « Mitigé », « Correct », « Bonne humeur », « Excellent ») traduit la moyenne.
- La tendance par rapport au sprint précédent est affichée : écart de moyenne (▲ +0,8, ▼ −1,2 ou « stable »).
- La répartition devient une pile de jetons par note (un jeton par vote), au-delà de 5 votes sur une note la pile affiche « +n ».
- Hors périmètre : courbe d'évolution sur plusieurs sprints, résultats visibles par les membres.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
- `resultats-sprint` (introduite par le change `resultats-sprint-animateur`, à archiver avant celui-ci) : ajout de l'humeur, de la tendance et de la présentation en jauge et en jetons. Les exigences existantes (moyenne « 3,8 sur 5 », répartition, conversion, votants, sans défilement) sont inchangées.

## Impact

- `web/store.js` : `getSprintResults` renvoie en plus `previous` (libellé et moyenne du sprint précédent).
- `web/index.html`, `web/app.js`, `web/style.css` : jauge, pastille d'humeur, tendance, jetons à la place de l'histogramme.
- `tests/store.test.js`, `tests/e2e/parcours.mjs` : nouveaux cas, adaptation des sélecteurs de l'histogramme.
- Migration Java : champ `previous` dans la réponse de `GET /teams/{name}/sprints/{label}/results`.
