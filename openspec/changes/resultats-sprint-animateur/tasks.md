# Tasks

## 1. Couche données (`store.js`)

- [ ] 1.1 Enregistrer `openedAt` à l'ouverture et à la réouverture d'un sprint, et ajouter `listSprints(team)` (plus récent d'abord, sprints sans date à la fin, indicateur `current`) (D1, D3) — vérif : tests `node --test` sur l'ordre, la réouverture et les données sans `openedAt`
- [ ] 1.2 Ajouter `getSprintResults(team, label)` : votes, moyenne exacte, répartition sur l'échelle actuelle, votants triés sans notes, conversion linéaire et `convertedCount` (D1, D2) — vérif : tests reprenant chaque scénario de la spec `resultats-sprint` (4,0 sur 5 ; 3,7 sur 5 ; aucun vote ; répartition 0/0/1/2/1 ; 5 sur 5 → 10 sur 10 et moyenne 7,0 ; 4 sur 5 → 7,75 rangé sur 8 ; tri « alice, Bob, Carole » ; aucune note dans l'objet renvoyé)

## 2. Bloc Résultats (UI)

- [ ] 2.1 Créer la carte « Résultats » (rubrique, sélecteur de sprint, moyenne « 3,8 sur 5 » avec virgule, nombre de votes, mention de conversion, votants sur deux lignes au plus avec « et N autres ») visible seulement pour l'animateur (D4) — vérif : e2e, visible pour l'animateur, absente pour un membre ; textes conformes aux scénarios
- [ ] 2.2 Créer l'histogramme vertical accessible (barres proportionnelles, effectifs, notes, note la plus fréquente en Violine, résumé textuel) (D5) — vérif : e2e, X barres et effectifs attendus ; texte accessible « note 4 : 2 votes »
- [ ] 2.3 Gérer le choix du sprint (sprint en cours par défaut, conservé au rafraîchissement, retour au sprint en cours à l'ouverture d'un sprint) et l'état « aucun sprint » (D4, D6) — vérif : e2e, consultation de « Sprint 1 » pendant que « Sprint 2 » est en cours, sans changer le sprint de saisie
- [ ] 2.4 Mettre à jour les résultats après vote, changement d'échelle et ouverture de sprint, et à la réception de l'événement `storage` (D6) — vérif : e2e avec deux onglets, le vote d'un membre dans l'onglet 2 met à jour l'onglet 1 sans rechargement

## 3. Mise en page sans défilement

- [ ] 3.1 Resserrer la carte « Sprint en cours » (note actuelle et message sur la ligne du bouton) et placer Résultats sous elle dans la grille ; ordre Sprint, Résultats, Pilotage sur petit écran (D4) — vérif : e2e, cas le plus chargé à 1366 × 600 (échelle 10, 200 caractères, messages, 6 votants) sans défilement, marge reportée ; téléphone : carte du sprint toujours entièrement visible
- [ ] 3.2 Monter le numéro de version `?v=` des fichiers et mettre à jour les captures `docs/captures/` — vérif : `index.html` et l'import de `app.js` portent le même nouveau numéro

## 4. Vérification d'ensemble

- [ ] 4.1 Rejouer `npm test` et `npm run test:e2e` complets — vérif : tout passe, aucune régression des scénarios existants

## Workflow follow-up

- Vérifier avec `/openspec-verify-change`, puis archiver avec `/openspec-archive-change`.
