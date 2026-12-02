# Proposal

## Why

Retours du test utilisateur de l'écran animateur : les champs « Ouvrir un sprint » et « Commentaire global » acceptent des textes sans limite, alors que 30 caractères pour un libellé et 200 pour un commentaire suffisent ; et l'animateur doit faire défiler la page pour atteindre le sprint en cours (son ressenti et son vote), placé sous le bloc Pilotage.

## What Changes

- Le libellé d'un sprint est limité à 30 caractères ; le champ de saisie est raccourci en conséquence.
- Le commentaire global est limité à 200 caractères, avec un compteur de caractères restants ; la zone de saisie est réduite.
- Les limites sont aussi contrôlées par la couche données, comme le fera le webservice.
- Réorganisation de la vue équipe : le sprint en cours (ressenti et vote) est visible sans défilement, pour l'animateur comme pour les membres. Sur grand écran, il est affiché à côté d'un bloc Pilotage plus compact ; sur petit écran, il passe avant le bloc Pilotage.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
- `pilotage-sprint` : longueur maximale du libellé de sprint (30 caractères) et du commentaire global (200 caractères).
- `ressenti-sprint` : le sprint en cours et la saisie du ressenti sont visibles sans défilement.

## Impact

- `web/store.js` : contrôle des longueurs dans `openSprint` et `setComment`.
- `web/index.html`, `web/app.js`, `web/style.css` : attributs `maxlength`, compteur de caractères, nouvelle mise en page de la vue équipe.
- `tests/store.test.js`, `tests/e2e/parcours.mjs` : nouveaux cas (limites, absence de défilement).
