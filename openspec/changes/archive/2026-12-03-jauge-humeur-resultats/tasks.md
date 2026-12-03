# Tasks

## 1. Couche données (`store.js`)

- [x] 1.1 Extraire le tri des sprints et ajouter `previous: { label, average } | null` à `getSprintResults` (D1) — vérif : tests `node --test` (précédent avec votes, sans vote, aucun précédent, moyenne convertie à l'échelle actuelle)

## 2. Bloc Résultats (UI)

- [x] 2.1 Remplacer le chiffre seul par la jauge SVG avec la moyenne au centre (D4) — vérif : e2e, « 7,5 », « sur 10 », « 6 votes » ; arc présent
- [x] 2.2 Ajouter la pastille d'humeur et la tendance (D2, D3) — vérif : e2e, « Bonne humeur », « ▲ +… » ou « = stable », absente sur le premier sprint
- [x] 2.3 Remplacer l'histogramme par les jetons (D5) — vérif : e2e, X notes, texte accessible « note 8 : 1 vote »

## 3. Mise en page

- [x] 3.1 Disposer la carte (D6), monter `?v=`, mettre à jour les captures — vérif : e2e 1366 × 600 sans défilement, téléphone sans défilement horizontal

## 4. Vérification d'ensemble

- [x] 4.1 Rejouer `npm test` et `npm run test:e2e`

## Workflow follow-up

- Archiver d'abord `resultats-sprint-animateur` (qui crée la spec `resultats-sprint`), puis vérifier et archiver ce change.
