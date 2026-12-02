# Tasks

## 1. Limites de longueur (couche données)

- [x] 1.1 Ajouter `SPRINT_LABEL_MAX` (30) et `COMMENT_MAX` (200) dans `web/store.js` et refuser les textes plus longs dans `openSprint` et `setComment` (D1) — vérif : nouveaux tests `node --test` (30 acceptés, 31 refusés ; 200 acceptés, 201 refusés ; espaces de fin ignorés) passent

## 2. Champs et compteur (UI)

- [x] 2.1 Reporter les limites dans les attributs `maxlength` depuis `store.js` (D1) — vérif : e2e, la saisie de 40 caractères ne garde que 30 ; celle de 250 n'en garde que 200
- [x] 2.2 Ajouter le compteur de caractères restants du commentaire, accessible, et dimensionner la zone à 4 lignes (D2) — vérif : e2e, « 50 caractères restants » après 150 caractères ; compteur juste au chargement d'un commentaire existant

## 3. Mise en page sans défilement (UI)

- [x] 3.1 Placer la carte du sprint avant le bloc Pilotage dans `index.html` et mettre en place la grille deux colonnes à partir de 960 px, avec un Pilotage compact et des marges resserrées (D3) — vérif : captures 1366 × 650 (animateur) et 390 × 844 (membre et animateur)
- [x] 3.2 Ajouter au parcours e2e les vérifications de non-défilement de la spec `ressenti-sprint` (D4), y compris après une validation — vérif : les nouvelles vérifications passent

## 4. Vérification d'ensemble

- [x] 4.1 Rejouer `npm test` et `npm run test:e2e` complets — vérif : tout passe, aucune régression

## Workflow follow-up

- Vérifier avec `/openspec-verify-change`, puis archiver avec `/openspec-archive-change`.
