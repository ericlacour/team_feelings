# Proposal

## Why

L'animateur recueille les ressentis mais ne peut pas encore les exploiter : aucune vue ne synthétise les notes d'un sprint. Pour animer la rétrospective, il a besoin de la moyenne, de la répartition des notes et de savoir qui a déjà voté, sur le sprint en cours comme sur les sprints précédents.

## What Changes

- Nouveau bloc « Résultats », visible uniquement par l'animateur, en permanence et toujours à jour (après chaque vote, et quand un vote est fait dans un autre onglet du même navigateur).
- Pour le sprint choisi : nombre de votes, moyenne (une décimale) et répartition des notes de 1 à X.
- Les notes saisies sur une autre échelle que l'échelle actuelle de l'équipe sont converties à l'échelle actuelle pour le calcul ; le bloc l'indique.
- La liste des pseudos ayant voté est affichée, sans jamais associer un pseudo à sa note.
- Un sélecteur permet d'afficher les résultats d'un sprint précédent ; par défaut, c'est le sprint en cours.
- L'écran de l'animateur reste sans défilement à 1366 × 600 (exigence existante de `ressenti-sprint`), bloc Résultats compris.
- Hors périmètre : export des résultats, graphiques d'évolution d'un sprint à l'autre, résultats visibles par les membres.

## Capabilities

### New Capabilities
- `resultats-sprint` : consultation par l'animateur des résultats d'un sprint (votes, moyenne, répartition, votants), avec conversion d'échelle, choix du sprint et mise à jour continue.

### Modified Capabilities
Aucune. L'exigence « Sprint en cours visible sans défilement » de `ressenti-sprint` s'applique telle quelle à l'écran enrichi : elle n'est pas modifiée.

## Impact

- `web/store.js` : liste des sprints d'une équipe, calcul des résultats d'un sprint, date d'ouverture des sprints.
- `web/index.html`, `web/app.js`, `web/style.css` : bloc Résultats, sélecteur de sprint, histogramme, rafraîchissement entre onglets.
- `tests/store.test.js`, `tests/e2e/parcours.mjs` : nouveaux cas.
- Migration Java : deux nouvelles routes à prévoir (`GET /teams/{name}/sprints`, `GET /teams/{name}/sprints/{label}/results`).
