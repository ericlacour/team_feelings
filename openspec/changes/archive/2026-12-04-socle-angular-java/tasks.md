# Tasks

## 1. Environnement de développement

- [x] 1.1 Installer Java 25 dans la session (OpenJDK par apt, voir D6) et vérifier Docker ou le PostgreSQL local pour les tests du webservice (D2, D6) — vérif : `java -version` affiche 25 ; une base PostgreSQL jetable accepte une connexion
- [x] 1.2 Proposer la mise à jour du script de démarrage de l'environnement `team_feelings` (D6), après avoir exécuté chaque étape à la main — vérif : script approuvé par l'utilisateur ; chaque étape ignorée quand son dossier manque

## 2. Contrat d'échange (`contract/`)

- [x] 2.1 Créer `contract/` sur le modèle de `priorisation-epic` : `package.json`, `openapi.yaml` (`getHealth`), schémas `health-response` et `problem`, exemples, `redocly.yaml`, `scripts/validate.mjs` et ses tests, README (D4) — vérif : `npm ci && npm run format:check && npm run validate && npm test` passent ; un exemple faussé est détecté

## 3. Webservice (`backend/`)

- [x] 3.1 Squelette Maven (wrapper, `pom.xml` aux versions de `priorisation-epic`, Spotless, Error Prone, JaCoCo, ArchUnit, jqwik, Testcontainers), paquets `com.teamfeelings.{domain,application,adapter,config}` (D2) — vérif : `./mvnw -B verify` passe
- [x] 3.2 Configuration : `DatabaseUrlConfig`, `AllowedOrigins`, `WebConfig`, `JacksonConfig`, journaux JSON, Flyway avec `V1__init.sql` (D2) — vérif : tests repris de `priorisation-epic` (URL au format Neon, origine refusée avec un joker, aucune origine par défaut, journaux JSON), migration appliquée au démarrage
- [x] 3.3 `GET /api/health` et `ContractExamplesTest` (D2, D4) — vérif : appel HTTP réel sur un port aléatoire, réponse égale à l'exemple `{ "status": "UP" }` du contrat, réponse valide contre `contract/schemas/health-response.json`
- [x] 3.4 `ArchitectureTest` (D2) — vérif : une dépendance interdite ajoutée volontairement fait échouer le test, puis est retirée
- [x] 3.5 `Dockerfile` sur le modèle de `priorisation-epic` — vérif : l'image démarre avec `--read-only --tmpfs /tmp -u 54321:0` et répond sur `/api/health`

## 4. Front (`frontend/`)

- [x] 4.1 Squelette Angular 22 (composants autonomes, mode strict), Vitest avec seuils de couverture, ESLint, Prettier, Playwright (D3) — vérif : `npm run lint && npm run format:check && npm test && npm run build` passent
- [x] 4.2 Charte : variables CSS de `web/style.css` reprises dans `src/styles/` (D3) — vérif : mêmes valeurs que le prototype (couleurs OVIA, rayons, police), comparées par un test qui lit les deux fichiers
- [x] 4.3 `config.json` (`write-config.mjs`, `api-base-url.mjs` et leurs tests) et page provisoire avec l'indicateur de disponibilité du webservice (D3) — vérif : tests unitaires des deux états ; e2e Playwright sur Chromium, Firefox et WebKit avec une réponse de santé simulée

## 5. CI, sécurité et documentation

- [x] 5.1 Jobs `contract`, `backend` (PostgreSQL 17, image Docker démarrée et sondée) et `frontend` dans `ci.yml`, jobs du prototype conservés (D5) — vérif : `actionlint` local sans erreur ; CI verte sur la PR
- [x] 5.2 Workflows `codeql.yml`, `gitleaks.yml`, `dependency-review.yml`, `actionlint.yml`, et `dependabot.yml` étendu (D5) — vérif : workflows verts sur la PR ; `dependabot.yml` couvre `/`, `/frontend`, `/contract`, `/backend` (Maven et Docker) et les actions
- [x] 5.3 README : organisation du dépôt, prérequis, lancement local (base, webservice, front), vérifications avant un push, réglages GitHub manuels, statut du prototype pendant la migration — vérif : les commandes du README ont été exécutées telles quelles dans la session
- [x] 5.4 Rejouer toutes les vérifications : prototype (`npm test`, `npm run test:e2e`, `npm run spec`), contrat, webservice, front — vérif : tout passe

## Workflow follow-up

- Vérifier avec `/openspec-verify-change`, puis archiver avec `/openspec-archive-change`.
- Change suivant : la parité fonctionnelle (connexion, pilotage, ressenti, résultats, clôture, WebSocket).
