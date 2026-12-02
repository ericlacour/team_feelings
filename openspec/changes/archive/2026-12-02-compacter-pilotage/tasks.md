# Tasks

## 1. Pilotage compact

- [x] 1.1 Mettre l'échelle sur une ligne (D1) — vérif : capture 1366 × 600
- [x] 1.2 Commentaire sur 4 lignes, marges de page réduites, compteur et bouton sur la même ligne (D2) — vérif : capture 1366 × 600 ; compteur toujours juste
- [x] 1.3 Resserrer le bandeau : titre, espacements, boutons, messages (D3) — vérif : hauteur du bloc Pilotage avec message mesurée ≤ 450 px
- [x] 1.4 Remplacer les trois messages du bloc Pilotage par un message unique sous le titre (D5) — vérif : e2e, les messages d'échelle, de sprint et de commentaire s'affichent dans `#pilotage-message`

## 2. Tests

- [x] 2.1 Passer les vérifications portable à 1366 × 600 et ajouter le cas « messages affichés, aucun défilement » (D4) — vérif : `npm run test:e2e` passe en entier, `npm test` aussi

## Workflow follow-up

- Archiver avec `/openspec-archive-change`.
