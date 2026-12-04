# Proposal

## Why

Le socle est en place (`socle-angular-java`), mais l'équipe utilise toujours le prototype `web/`, dont les données restent dans chaque navigateur : les membres ne peuvent pas voter depuis leur propre poste, et l'animateur ne voit les votes que s'ils ont été saisis sur le même poste. Ce change est l'étape 2 de la migration : la nouvelle version (front Angular, webservice Java, PostgreSQL) fait tout ce que fait le prototype, avec des données partagées par toute l'équipe et un écran qui se met à jour en temps réel. Il débloque ensuite le déploiement (étape 3) et l'historique importé (`historique-sprints-importe`).

## What Changes

- **Webservice** : domaine (équipe, sprint, ressenti, calcul des résultats), cas d'usage, tables `team`, `sprint` et `feeling` (migration Flyway `V2`), routes REST pour rejoindre une équipe, régler l'échelle, ouvrir, commenter et clore un sprint, enregistrer un ressenti, lister les sprints et lire les résultats. Mêmes règles et mêmes messages d'erreur que `web/store.js`.
- **Temps réel** : canal WebSocket par équipe. Après chaque écriture, le webservice prévient tous les postes connectés à l'équipe, qui relisent leur propre vue ; l'écran équipe (sprint en cours, clôture, commentaire, échelle, votes et votants de l'animateur) se met à jour sans rechargement, sur tous les postes.
- **Front** : écrans de connexion et d'équipe (Mon ressenti, Pilotage, Résultats avec jauge, humeur, tendance, jetons et votants), à l'identique du prototype : mêmes textes, même charte, mêmes contraintes d'affichage sans défilement (1366 × 600 et 390 × 844).
- **Contrat** : routes REST ajoutées à `openapi.yaml`, nouveau `asyncapi.yaml` pour le canal WebSocket, schémas et exemples.
- **Tests** : chaque scénario des specs `connexion`, `pilotage-sprint`, `ressenti-sprint` et `resultats-sprint` devient un test (domaine, route ou parcours navigateur). Les vérifications du parcours `tests/e2e/parcours.mjs` sont reprises dans des parcours Playwright contre le vrai webservice et une vraie base, sur trois navigateurs.
- **Bornes** : pseudo et nom d'équipe limités à 40 caractères (le prototype n'en avait pas ; une base partagée en a besoin).
- Pas de reprise des données du prototype : la nouvelle version démarre vide. L'historique des moyennes passera par l'import Excel (`historique-sprints-importe`).
- Le prototype `web/` reste inchangé et en service jusqu'au déploiement ; il sera retiré par un change dédié.
- Hors périmètre : déploiement (Render, Neon), authentification ou jeton d'animation (le rôle reste déclaratif), historique importé.

## Capabilities

### New Capabilities
- `partage-equipe` : données d'équipe partagées entre les postes et mise à jour en temps réel de l'écran équipe, y compris après une perte de connexion.

### Modified Capabilities
- `connexion` : longueur maximale de 40 caractères pour le pseudo et le nom d'équipe.
- `ressenti-sprint` : la clôture apparaît sans rechargement sur un autre poste, plus seulement dans un autre onglet du même navigateur.
- `resultats-sprint` : les votes et la clôture faits depuis un autre poste mettent à jour les résultats de l'animateur sans rechargement.

## Impact

- `backend/` : paquets `domain`, `application`, `adapter/in/rest`, `adapter/in/ws`, `adapter/out/persistence`, configuration WebSocket ; migration `V2__equipes_sprints_ressentis.sql`.
- `frontend/` : routes `/connexion` et `/equipe`, services d'API et de WebSocket, composants de l'écran équipe, feuilles de style reprises de `web/style.css` ; la page provisoire du socle disparaît.
- `contract/` : `openapi.yaml` étendu, `asyncapi.yaml` créé, nouveaux schémas et exemples.
- CI : job de parcours de bout en bout (webservice, PostgreSQL 17, front construit, trois navigateurs).
- `README.md` : utilisation de la nouvelle version en local.
- Aucun changement dans `web/` ni `tests/`.
