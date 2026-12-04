# Design

## Context

Voir `proposal.md` (Why). Ce change démarre la migration décidée dès le premier change (`saisie-ressenti-sprint`, plan de migration) ; il ne pose que le socle technique.

**Référence : `priorisation-epic`**, le plus proche de ce projet (import Excel, Flyway, PostgreSQL) et le plus récent. `planning-poker` suit la même organisation. Relevés dans `priorisation-epic` :
- `backend/` : Java 25, Spring Boot 4.2.0 (`spring-boot-starter-webmvc`, `-websocket`, `-data-jpa`, `-validation`, `-flyway`), PostgreSQL 17, Maven Wrapper ; paquets `domain`, `application`, `adapter/in/rest`, `adapter/in/ws`, `adapter/out/persistence`, `config` ; Spotless (google-java-format), Error Prone, JaCoCo, ArchUnit, jqwik, Testcontainers ; `DatabaseUrlConfig` (URL au format Neon), `AllowedOrigins` (CORS sans joker) ; `HealthController` (`GET /api/health` → `{ "status": "UP" }`) ; `Dockerfile` en deux étapes, UID arbitraire, lecture seule hors `/tmp`, journaux JSON.
- `frontend/` : Angular 22, TypeScript 6, Vitest, ESLint, Prettier, Playwright ; `scripts/write-config.mjs` écrit `public/config.json` (`apiBaseUrl`) à partir de `API_BASE_URL` ; `inject-csp.mjs` ; écran de réveil du webservice (`wake/`).
- `contract/` : OpenAPI 3.2, AsyncAPI 3.1, JSON Schema 2020-12 avec `$id` égal au nom du fichier, `examples/<schéma>/<cas>.json`, `scripts/validate.mjs` (Redocly, Ajv) et ses tests, Prettier.
- CI : un job par dossier, service PostgreSQL 17 pour le backend, image Docker démarrée et sondée ; workflows de sécurité séparés.

**Côté `team_feelings`** : le prototype `web/` et ses tests (`tests/`, `npm test`, `npm run test:e2e`), la CI existante (`openspec`, `store`, `e2e`), Dependabot mensuel avec 7 jours de délai, l'environnement cloud `team_feelings` (script de démarrage : `npm ci`). Le conteneur cloud dispose de PostgreSQL 16 et de Node 22, mais pas d'un démon Docker, et le réseau n'y permet pas de télécharger Temurin ni les navigateurs Firefox et WebKit de Playwright.

## Goals / Non-Goals

**Goals:**
- Reprendre à l'identique les conventions de `priorisation-epic`, pour qu'une personne qui connaît un projet s'y retrouve dans l'autre.
- Une CI verte dès ce change, chaque dossier vérifié par son propre job.
- Garder le prototype utilisable et testé pendant toute la migration.

**Non-Goals:**
- Toute fonctionnalité métier, le schéma de base métier et le WebSocket (change de parité).
- Le déploiement (troisième change).
- Une authentification ou un jeton d'animation.

## Decisions

### D1 : Organisation du dépôt

```
backend/    webservice Java (com.teamfeelings)
frontend/   front Angular
contract/   contrat d'échange
web/        prototype (inchangé, retiré après la parité)
tests/      tests du prototype (inchangés)
openspec/   specs communes aux deux versions
```

Le `package.json` racine reste celui du prototype et d'OpenSpec ; `frontend/` et `contract/` ont chacun le leur, avec leur `package-lock.json`, comme dans `priorisation-epic`.

- *Alternative écartée* : déplacer le prototype dans `prototype/`. Cela casse les chemins de la CI et du README pour un dossier appelé à disparaître.

### D2 : Webservice

- Paquet racine `com.teamfeelings`, artefact `team-feelings-backend`, jar `team-feelings.jar`.
- Mêmes dépendances que `priorisation-epic`, versions identiques, sauf Apache POI et Commons CSV, qui arriveront avec l'historique importé. Le starter WebSocket est déclaré dès maintenant, pour que le socle compile déjà avec la configuration Spring complète.
- Classes `config` reprises et renommées : `DatabaseUrlConfig`, `AllowedOrigins`, `WebConfig`, `JacksonConfig`. Variables d'environnement identiques : `PORT`, `DATABASE_URL`, `ALLOWED_ORIGINS`.
- Flyway avec une migration `V1__init.sql` qui ne crée qu'un commentaire de schéma, pour que la chaîne de migration soit testée dès le socle. Les tables `team`, `sprint` et `feeling` arrivent avec la parité.
- `ArchitectureTest` (ArchUnit), règles de `priorisation-epic` : `domain` ne dépend que du JDK ; `application` ne dépend que du domaine (et de SLF4J) ; les adaptateurs ne dépendent pas les uns des autres ; rien hors de `config` ne dépend de `config`. Les adaptateurs utilisent Spring (par exemple `@RestController`), le domaine et l'application jamais. Des classes volontairement fautives (`archfixture`) vérifient que chaque règle échoue bien.
- Tests qui démarrent l'application : PostgreSQL 17 par Testcontainers, ou `TEST_DATABASE_URL` sans Docker (même mécanisme que `priorisation-epic`). En session cloud, `TEST_DATABASE_URL` pointe vers le PostgreSQL 16 local : un écart de version mineur accepté pour le développement, la CI restant sur PostgreSQL 17.

### D3 : Front

- Angular 22 en composants autonomes, `strictTemplates`, TypeScript strict.
- **Charte** : `src/styles/` reprend les variables CSS de `web/style.css` (couleurs OVIA, rayons, ombres, police Aptos), sans les réécrire, pour que la parité ait la même apparence que le prototype.
- **Configuration** : `scripts/write-config.mjs` et `api-base-url.mjs` repris de `priorisation-epic` (`API_BASE_URL`, `http://localhost:8080` en développement).
- **Page provisoire** : en-tête aux couleurs de la charte et un indicateur « Webservice disponible » ou « Webservice injoignable », obtenu par `GET /api/health`. Elle sera remplacée par l'écran de connexion de la parité.
- Tests Vitest avec seuils de couverture, ESLint, Prettier, e2e Playwright sur Chromium, Firefox et WebKit. L'e2e du socle se contente de charger la page contre une réponse de santé simulée.

### D4 : Contrat d'échange

Structure et script de validation repris de `priorisation-epic`, réduits à ce qui existe : `openapi.yaml` avec `getHealth`, schémas `health-response` et `problem`, et leurs exemples. Pas encore d'`asyncapi.yaml` : il arrive avec le WebSocket de la parité, et le script de validation l'accepte absent. Un test côté backend (`ContractExamplesTest`) vérifie que la réponse réelle de `/api/health` est valide contre `health-response.json`.

### D5 : CI et sécurité

- `ci.yml` : on ajoute `contract`, `backend` (avec un service PostgreSQL 17, puis la construction de l'image Docker et un démarrage sondé sur `/api/health`) et `frontend` (lint, format, tests, build, e2e). Les jobs existants restent inchangés.
- Workflows `codeql.yml` (Java, JavaScript/TypeScript, Actions), `gitleaks.yml`, `dependency-review.yml` et `actionlint.yml`, repris de `priorisation-epic`.
- `dependabot.yml` : ajout de `maven` (`/backend`), `docker` (`/backend`), `npm` (`/frontend` et `/contract`), avec la même cadence mensuelle, le même délai de 7 jours et des groupes par écosystème.
- Les réglages GitHub (protection de `main`, secret scanning) restent manuels ; le README les liste.

### D6 : Environnement cloud

Le script de démarrage de l'environnement `team_feelings` installe Java 25 s'il manque, par le paquet `openjdk-25-jdk-headless` du dépôt apt (le téléchargement de Temurin est bloqué par le réseau de la session ; la CI et l'image Docker restent sur Temurin), et le choisit comme Java par défaut. Il lance ensuite `npm ci` à la racine, dans `contract/` et dans `frontend/`, puis `./mvnw -q -B -DskipTests package` dans `backend/` pour remplir le cache Maven (`dependency:go-offline` échoue sur un descripteur d'artefact ancien d'un plugin) ; cette dernière étape n'est pas bloquante. Chaque étape est ignorée si son dossier n'existe pas, pour que le script fonctionne sur `main` avant comme après ce change. Node 22, présent dans le conteneur, suffit au front et au contrat (un avertissement `EBADENGINE` signale l'écart avec `engines`) : le script n'installe pas Node 24. La base de test locale (`TEST_DATABASE_URL`) reste à créer à la main, le script ne contenant aucun mot de passe. La mise à jour est proposée par l'outil d'environnement et approuvée par l'utilisateur ; on n'ajoute pas de hook `SessionStart` au dépôt.

## Risks / Trade-offs

- [Volume de la PR : trois squelettes et leur outillage] → Aucun code métier. Les fichiers repris de `priorisation-epic` sont signalés dans la description de la PR, pour que la relecture porte sur les écarts.
- [Versions très récentes (Java 25, Spring Boot 4.2, Angular 22)] → Ce sont les versions des deux projets de référence ; Dependabot les fera évoluer ensemble.
- [Deux versions de l'application en parallèle pendant la migration] → Le prototype n'évolue plus fonctionnellement ; toute nouvelle fonctionnalité attend la parité.
- [CI plus longue] → Jobs parallèles et caches Maven et npm ; l'e2e multi-navigateurs ne porte que sur une page dans ce change.

## Migration Plan

Aucune donnée à migrer : le prototype garde ses données dans le navigateur, et la base du webservice démarre vide. Retour arrière : supprimer `backend/`, `frontend/`, `contract/` et les workflows ajoutés ; le prototype n'est pas touché.
