# Tasks

## 1. Couche données (`store.js`)

- [x] 1.1 Ajouter la constante exportée `ANONYMITY_MIN = 3` et appliquer le seuil dans `computeResults` (`average` et `distribution` à `null`, `masked`, `missing`), pour le sprint consulté comme pour `previous` (D1) — vérif : tests `node --test` à 0, 1, 2 et 3 votes (valeurs du tableau D1), sprint précédent à 2 votes → `previous.average` nul, conversion sous le seuil → `convertedCount` renvoyé sans moyenne
- [x] 1.2 Mettre à jour les tests existants qui comptent moins de 3 votes (aucun vote : répartition `null` ; conversions « 5 sur 5 et 4 sur 10 », « 4 sur 5 → 7,75 », sprint précédent) avec les données des scénarios modifiés de la spec — vérif : `npm test` passe, scénarios « Notes sur deux échelles » (7,0 sur 10) et « Note convertie non entière » (3,25, rangée sur 8) couverts

## 2. Bloc Résultats (UI)

- [x] 2.1 Ajouter le bloc `#resultats-attente` (message « encore N vote(s) à recueillir », votants, mention de conversion) et les trois états exclusifs de `renderResults`, avec la fonction de texte des votants partagée (D2) — vérif : e2e, à 1 puis 2 votes sur « Sprint 2 » : message exact du scénario, votants affichés, jauge, humeur, tendance et jetons absents
- [x] 2.2 Remettre à zéro l'état d'animation en état masqué (D3) — vérif : e2e, au troisième vote les résultats apparaissent sans rechargement avec la moyenne attendue et la jauge remplie

## 3. Parcours e2e et documentation

- [x] 3.1 Ajouter un troisième vote à « Sprint 1 » dans le parcours et recalculer les valeurs attendues (moyenne de « Sprint 1 », conversions, tendance de « Sprint 2 ») (D4) — vérif : `npm run test:e2e` passe, y compris « sprint précédent sous le seuil : aucune tendance » si l'on consulte un sprint dont le précédent a 2 votes
- [x] 3.2 Monter le numéro `?v=` (`index.html` et import de `store.js` dans `app.js`), mettre à jour les captures `docs/captures/` et mentionner le seuil dans le README — vérif : même numéro aux deux endroits, capture des résultats régénérée

## 4. Vérification d'ensemble

- [x] 4.1 Rejouer `npm test`, `npm run test:e2e` et `openspec validate --all` — vérif : tout passe, écran animateur toujours sans défilement à 1366 × 600

## Workflow follow-up

- Vérifier avec `/openspec-verify-change`, puis archiver avec `/openspec-archive-change`.
- Reporter la même règle dans le webservice Java lors de la migration.
