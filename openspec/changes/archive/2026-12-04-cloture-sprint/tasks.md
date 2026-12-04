# Tasks

## 1. Couche données (`store.js`)

- [x] 1.1 Ajouter la règle « clos » (`closedAt` ou sprint autre que le sprint en cours) et l'opération `closeSprint` (D1, D2) — vérif : tests `node --test` : clôture du sprint en cours (`closedAt` posé, `currentSprint` inchangé), erreur sans sprint et sur un sprint déjà clos, sprint existant sans `closedAt` et non courant vu comme clos
- [x] 1.2 Revoir `openSprint` : clôture automatique du sprint en cours ouvert, libellé du sprint en cours ouvert sans effet, refus d'un libellé de sprint clos, retour `{ label, closed }` (D2) — vérif : test « libellé déjà utilisé » inversé (refus, message « existe déjà et il est clos », sprint en cours inchangé), test de la clôture automatique, test du même libellé ouvert (ressentis et `openedAt` conservés)
- [x] 1.3 Refuser `saveFeeling` sur un sprint clos, y compris un sprint non courant ; laisser `setComment` autorisé (D2) — vérif : tests de refus après clôture et sur un ancien sprint, ressentis inchangés ; commentaire enregistré sur un sprint clos
- [x] 1.4 Masquer `average` et `distribution` d'un sprint ouvert dans `computeResults`, ajouter `closed` aux résultats, à `listSprints` et à `getTeamState` (D3) — vérif : tests sur les quatre lignes du tableau D3 ; tendance absente quand le sprint choisi est ouvert ; tests existants des moyennes, conversions et tendances adaptés en clôturant les sprints

## 2. Pilotage (UI)

- [x] 2.1 Ajouter le bouton « Clore le sprint » sur la ligne du libellé « Ouvrir un sprint », désactivé sans sprint ou sur un sprint clos, masqué pour un membre (D5) — vérif : e2e, bouton indisponible avant l'ouverture et après la clôture, absent pour un membre
- [x] 2.2 Confirmation `window.confirm` avec les deux textes (seuil atteint ou non), puis clôture et message « « X » est clos. » ; message d'ouverture qui mentionne le sprint clos automatiquement (D5) — vérif : e2e, annulation sans effet, texte de confirmation à 2 votes, messages exacts des scénarios
- [x] 2.3 Afficher le refus de réouverture d'un libellé clos dans le message du Pilotage — vérif : e2e, rouvrir « Sprint 1 » refusé, sprint en cours inchangé

## 3. Saisie du ressenti sur un sprint clos (UI)

- [x] 3.1 État « Sprint clos » du bloc de saisie : surtitre, message, note de la personne en lecture seule, formulaire masqué, texte adapté au rôle (D6) — vérif : e2e, membre ayant voté (« Votre note : 6 sur 7. ») et membre n'ayant pas voté, sur ordinateur et téléphone
- [x] 3.2 Rafraîchissement complet sur l'événement `storage` quand le sprint en cours ou son état clos change (D7) — vérif : e2e à deux onglets, clôture dans l'onglet animateur → l'onglet membre affiche « Ce sprint est clos » sans rechargement ; vote validé avant le rafraîchissement refusé avec le message de la couche données

## 4. Bloc Résultats (UI)

- [x] 4.1 États `en-cours` et `insuffisant` dans `#resultats-attente` avec leurs messages, libellés « (en cours) » / « (clos) » dans la liste des sprints (D4) — vérif : e2e, messages exacts des scénarios à 1, 2 et 4 votes sur un sprint ouvert, puis clos à 2 votes ; ni jauge, ni humeur, ni tendance, ni jetons tant que le sprint est ouvert
- [x] 4.2 Apparition des résultats à la clôture, avec l'animation existante — vérif : e2e, clôture de « Sprint 2 » à 6 votes → moyenne 7,5, tendance « ▲ +1,0 », jauge remplie, sans rechargement

## 5. Parcours e2e et documentation

- [x] 5.1 Réorganiser `tests/e2e/parcours.mjs` : accepter les dialogues de confirmation, vérifier « Sprint 2 » ouvert de 1 à 6 votes (sans résultats chiffrés), le clore, puis vérifier résultats, tendance et votes refusés ; adapter les scénarios de l'équipe « Panda » (seuil sur sprints clos) — vérif : `npm run test:e2e` passe
- [x] 5.2 Vérifier le non-défilement en 1366 × 600 avec le bouton « Clore le sprint » et le cas le plus chargé sur un sprint clos — vérif : checks e2e de non-défilement passent, Pilotage entièrement visible
- [x] 5.3 Monter le numéro `?v=` (`index.html` et import de `store.js` dans `app.js`), mettre à jour le README (clôture, réouverture refusée) et les captures `docs/captures/` — vérif : même numéro aux deux endroits, captures régénérées (sprint ouvert, sprint clos, résultats)

## 6. Vérification d'ensemble

- [x] 6.1 Rejouer `npm test`, `npm run test:e2e` et `openspec validate --all` — vérif : tout passe

## Workflow follow-up

- Vérifier avec `/openspec-verify-change`, puis archiver avec `/openspec-archive-change`.
- Reporter les mêmes règles dans le webservice Java lors de la migration : endpoint de clôture, refus des ressentis sur un sprint clos, résultats chiffrés réservés aux sprints clos.
