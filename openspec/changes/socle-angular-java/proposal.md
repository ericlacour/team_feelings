# Proposal

## Why

Le prototype garde ses données dans chaque navigateur : l'équipe ne peut pas voter depuis ses propres postes, et le change `historique-sprints-importe` attend une base partagée. La migration vers la stack des projets `planning-poker` et `priorisation-epic` (front Angular, webservice Java, PostgreSQL) est découpée en trois changes, chacun livré par sa propre PR :

1. **`socle-angular-java`** (ce change) : les squelettes du webservice, du front et du contrat d'échange, la CI et l'outillage de sécurité, sans aucune fonctionnalité métier.
2. **Parité** : connexion, pilotage, ressenti, résultats et clôture du sprint, avec les scénarios des specs actuelles comme tests, et la mise à jour en temps réel par WebSocket.
3. **Déploiement** : Render et Neon, comme `priorisation-epic`.

Poser le socle à part garde la PR de parité lisible : elle ne contiendra que du métier.

## What Changes

- **`backend/`** : webservice Java 25, Spring Boot 4.2, Maven, architecture hexagonale (`domain`, `application`, `adapter`, `config`), PostgreSQL 17 avec Flyway. Seule route : `GET /api/health`. Contrôles de qualité repris de `priorisation-epic` : Spotless, Error Prone, ArchUnit, JaCoCo, Testcontainers. Image Docker exécutable sous un UID arbitraire.
- **`frontend/`** : Angular 22, charte OVIA reprise des variables CSS de `web/style.css`, adresse du webservice lue dans un `config.json` au démarrage, tests Vitest, ESLint, Prettier, e2e Playwright. Une page d'accueil provisoire indique si le webservice répond.
- **`contract/`** : contrat d'échange en OpenAPI 3.2 et JSON Schema 2020-12, avec exemples et script de validation. Il décrit `GET /api/health` et la réponse d'erreur `application/problem+json`.
- **CI** : jobs `contract`, `backend` et `frontend` ajoutés à `.github/workflows/ci.yml` ; les jobs du prototype (`openspec`, `store`, `e2e`) restent en place.
- **Sécurité** : CodeQL, Gitleaks, Dependency Review, actionlint ; Dependabot étendu à Maven, Docker et aux deux nouveaux dossiers npm.
- **Prototype `web/`** : inchangé et toujours testé. Il reste la référence jusqu'à la fin de la parité, puis sera retiré par un change dédié.
- **Environnement cloud** : le script de démarrage de l'environnement `team_feelings` installe Java 25 et prépare les dépendances des nouveaux dossiers.
- Hors périmètre : toute fonctionnalité métier, le WebSocket, le schéma de base métier, le déploiement, un jeton d'animation (le rôle reste déclaratif).

## Capabilities

### New Capabilities
Aucune : ce change ne pose que l'outillage, sans comportement visible pour l'équipe (`skip_specs: true`).

### Modified Capabilities
Aucune.

## Impact

- Nouveaux dossiers `backend/`, `frontend/`, `contract/` ; `web/` et `tests/` inchangés.
- `.github/workflows/` : `ci.yml` étendu ; nouveaux `codeql.yml`, `gitleaks.yml`, `dependency-review.yml`, `actionlint.yml`. `.github/dependabot.yml` étendu.
- `README.md` : nouvelle organisation du dépôt, prérequis (JDK 25, Node ≥ 24.15, Docker ou PostgreSQL), commandes de lancement et de vérification.
- Environnement cloud `team_feelings` : script de démarrage mis à jour (approbation de l'utilisateur requise).
