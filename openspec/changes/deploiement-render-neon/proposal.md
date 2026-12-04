# Proposal

## Why

La nouvelle version (front Angular, webservice Java, PostgreSQL) fait tout ce que fait le prototype et partage les données entre les postes, mais elle ne tourne qu'en local : l'équipe ne peut pas encore s'en servir. Ce change est l'étape 3 de la migration : la mettre en ligne sur Render (front et webservice) et Neon (base), comme `priorisation-epic`, avec un guide pas à pas des actions à faire dans ces deux services, pour qu'elle devienne la version à utiliser.

## What Changes

- **Blueprint Render** (`deploy/render.yaml`) : webservice `team-feelings-api` (image Docker de `backend/`, Francfort, offre gratuite, contrôle de santé `/api/health`) et site statique `team-feelings-app` (build Angular de `frontend/`, réécriture vers `index.html` pour `/connexion` et `/equipe`, en-têtes de sécurité). Les secrets (`DATABASE_URL`) et les adresses croisées (`ALLOWED_ORIGINS`, `API_BASE_URL`) sont saisis dans Render, jamais dans le dépôt. Déploiement manuel, en dehors des rétros.
- **Guide de mise en ligne** (`deploy/README.md`) : création du projet Neon (PostgreSQL 17, Francfort, connexion directe sans pooler), création des services Render par blueprint (ou à la main), liaison des deux adresses, vérifications, mises à jour, règles d'usage (données non confidentielles, sauvegardes), offres gratuites et mises en veille, conduite à tenir si la chaîne Neon fuit.
- **Réveil du service** : sur l'offre gratuite, le webservice Render s'endort après environ 15 minutes sans trafic et met jusqu'à une minute à se réveiller, au-delà du délai de 15 s des appels du front. Le front attend désormais le réveil (`GET /api/health` répété) en affichant « Réveil du service… », puis « Le service ne répond pas. » avec « Réessayer » au bout de 3 minutes, au lieu d'une erreur de connexion.
- **Chaîne Neon telle quelle** : le webservice accepte la chaîne copiée depuis Neon sans retouche ; le paramètre `channel_binding`, que le pilote JDBC ne connaît pas sous ce nom, est retiré à la conversion (le chiffrement reste exigé par `sslmode=require`).
- **Contrôle après déploiement** (`deploy/smoke.mjs`) : script sans dépendance, lancé par l'utilisateur après chaque mise en ligne, qui vérifie la santé de l'API, CORS et le WebSocket pour l'adresse du front, le refus d'une autre origine, et la cohérence du front (`config.json`, CSP) avec l'adresse de l'API — sans créer de donnée.
- **Contrôle du blueprint en CI** : un test vérifie que `render.yaml` reste cohérent avec le dépôt (chemin du contrôle de santé, dossier publié par Angular, version de Node, variables attendues).
- **README** : la nouvelle version, une fois en ligne, devient la version à utiliser ; lien vers le guide de mise en ligne. Le prototype `web/` reste disponible jusqu'à son retrait (change dédié).
- Hors périmètre : déploiement automatique (étiquette ou commit), nom de domaine personnalisé, plusieurs instances du webservice (le temps réel reste en mémoire d'une instance), authentification, retrait du prototype, import de l'historique.

## Capabilities

### New Capabilities
- `disponibilite-service` : comportement de l'application quand le webservice est en veille ou indisponible à l'ouverture (attente du réveil, message, nouvel essai).

### Modified Capabilities
<!-- Aucune : les specs fonctionnelles (connexion, pilotage, ressenti, résultats, partage) ne changent pas. -->

## Impact

- `deploy/` (nouveau) : `render.yaml`, `README.md`, `smoke.mjs` et ses tests, test de cohérence du blueprint.
- `frontend/` : service et écran de réveil, textes dans `messages.fr.ts`, tests Vitest et e2e simulé.
- `backend/` : `DatabaseUrlConfig` (retrait de `channel_binding`) et son test.
- CI (`ci.yml`) : tests de `deploy/` ajoutés à un job existant.
- `README.md` : statut des deux versions, lien vers `deploy/README.md`.
- Comptes et services externes, créés par l'utilisateur : projet Neon `team-feelings`, services Render `team-feelings-api` et `team-feelings-app`. Aucun secret dans le dépôt ni dans GitHub (pas de déploiement automatique).
- Aucun changement dans `web/`, `tests/`, `contract/` ni dans les règles métier.
