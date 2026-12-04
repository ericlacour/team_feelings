# team_feelings
Ressenti de l'équipe après un sprint

> **Nouvelle version** (front Angular, webservice Java, base PostgreSQL partagée par toute l'équipe, même stack que `planning-poker` et `priorisation-epic`) : une fois mise en ligne sur Render et Neon, elle devient **la version à utiliser** ; la mise en ligne et les mises à jour suivent le guide [`deploy/README.md`](deploy/README.md). Le prototype `web/` reste disponible jusqu'à son retrait par un change dédié ; il n'évolue plus fonctionnellement. Étapes de la migration : socle technique (fait), parité fonctionnelle (faite), déploiement (prêt, mise en ligne à faire par l'utilisateur).

## Organisation du dépôt

```
web/        prototype statique, disponible jusqu'à son retrait (données dans le navigateur)
tests/      tests du prototype (node --test et parcours Playwright)
backend/    webservice Java 25, Spring Boot 4.2, PostgreSQL et Flyway (paquet com.teamfeelings)
frontend/   front Angular 22
contract/   contrat d'échange entre le front et le webservice (OpenAPI 3.2, JSON Schema 2020-12)
deploy/     mise en ligne sur Render et Neon : blueprint, contrôle après déploiement, guide
openspec/   specs fonctionnelles, communes aux deux versions, et changes en cours
```

## Prototype web (page statique, disponible jusqu'à son retrait)

En fin de sprint, chaque personne de l'équipe se connecte avec un pseudo et note son ressenti sur une échelle de 1 à X. L'animateur règle X (de 3 à 10) pour l'équipe, ouvre le sprint par son libellé et rédige un commentaire global. Pendant le sprint, l'animateur voit le nombre de votes et qui a voté ; quand il clôt le sprint, les votes se figent et les résultats s'affichent (moyenne en jauge, humeur, tendance, répartition). Pour préserver l'anonymat, aucun résultat chiffré n'apparaît avant la clôture, ni pour un sprint clos avec moins de 3 votes. Ouvrir un nouveau sprint clôt le précédent ; un sprint clos ne peut pas être rouvert.

**Lancer l'application** (les modules JavaScript ne se chargent pas en ouvrant le fichier par double-clic) :

```bash
python3 -m http.server 8000 -d web
```

Sous Windows, utiliser `py` à la place de `python3` :

```bash
py -m http.server 8000 -d web
```

puis ouvrir http://localhost:8000. Sans Python, `npx serve web -l 8000` fonctionne aussi.

**Lancer les tests** de la couche données (Node 18 ou plus, aucune dépendance à installer) :

```bash
npm test
```

**Lancer le parcours complet dans un navigateur** (Playwright, 89 vérifications des scénarios d'interface). Préparation, une seule fois :

```bash
npm install
```

```bash
npx playwright install chromium
```

Puis :

```bash
npm run test:e2e
```

Si le Chromium installé ne correspond pas à la version attendue par Playwright (par exemple en session Claude Code dans le cloud), indiquer son chemin dans `CHROMIUM_PATH` :

```bash
CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e
```

**Valider les specs OpenSpec** (OpenSpec est une dépendance de développement, installée par `npm install`) :

```bash
npm run spec
```

> ⚠️ Prototype : les données sont enregistrées uniquement dans le navigateur (`localStorage`). Elles ne sont pas partagées entre postes et disparaissent si on efface les données du site. La persistance partagée arrivera avec la stack Angular / Java / PostgreSQL (voir `openspec/changes/saisie-ressenti-sprint/design.md`).

> Si la page reste vide ou affiche « La page n'a pas pu se charger » après une mise à jour, forcer le rechargement avec **Ctrl + F5** : le navigateur avait gardé d'anciens fichiers en cache. Pour les développeurs : augmenter le numéro `?v=` dans `web/index.html` et dans l'import de `web/app.js` à chaque livraison.

**Intégration continue** (`.github/workflows/ci.yml`) : à chaque pull request et à chaque push sur `main`, GitHub vérifie les specs OpenSpec (`openspec`), les tests de la couche données (`store`) et le parcours navigateur (`e2e`), en plus des jobs de la nouvelle version (voir plus bas). Dependabot (`.github/dependabot.yml`) propose chaque mois les mises à jour groupées des dépendances et des actions.

Charte graphique : [`docs/charte-graphique-ovia.md`](docs/charte-graphique-ovia.md) (couleurs OVIA, police Aptos), appliquée dans `web/style.css` et reprise telle quelle dans `frontend/src/styles/tokens.css`.

Structure : `web/store.js` (données, seul module à remplacer lors de la migration), `web/app.js` (interface), `web/style.css` (charte graphique, variables CSS), `tests/` (tests `node --test` de la couche données, et `tests/e2e/` pour le parcours navigateur).

## Nouvelle version (Angular, Java)

Mêmes fonctions que le prototype (connexion par pseudo, Pilotage de l'animateur, ressenti, résultats à la clôture), mais les données sont **partagées** : enregistrées par le webservice dans PostgreSQL, elles sont les mêmes sur tous les postes de l'équipe. Chaque écran se met à jour **sans rechargement**, en moins de 2 secondes, quand un autre poste ouvre ou clôt un sprint, modifie le commentaire ou l'échelle, ou vote (WebSocket) ; en cas de coupure, « Connexion perdue, reconnexion en cours… » s'affiche, puis l'écran reprend l'état courant.

**Écarts avec le prototype**, figé jusqu'à son retrait : le pseudo et le nom d'équipe sont limités à 40 caractères dans la nouvelle version seulement, et seule la nouvelle version partage les données entre postes et met les écrans à jour en temps réel.

**En ligne** : front sur Render (`team-feelings-app`), webservice sur Render (`team-feelings-api`), base sur Neon (`team-feelings`). Création des services, vérification (`node deploy/smoke.mjs`), mises à jour et dépannage : [`deploy/README.md`](deploy/README.md). À l'ouverture, si le webservice est en veille, l'application affiche « Réveil du service… » le temps qu'il réponde.

**Prérequis** : JDK 25, Node 24.15 ou plus, et Docker ou un PostgreSQL local (16 ou plus ; la CI utilise PostgreSQL 17).

### Lancer en local

1. **Base de données**, avec Docker :

   ```bash
   docker run -d --name team-feelings-db -e POSTGRES_USER=tf -e POSTGRES_PASSWORD=tf -e POSTGRES_DB=team_feelings -p 5432:5432 postgres:17
   ```

   Sans Docker, créer l'utilisateur `tf` (mot de passe `tf`) et la base `team_feelings` dans un PostgreSQL local.

2. **Webservice** (port 8080 ; Flyway crée le schéma au démarrage), dans `backend/` :

   ```bash
   DATABASE_URL=postgresql://tf:tf@localhost:5432/team_feelings ALLOWED_ORIGINS=http://localhost:4200 ./mvnw spring-boot:run
   ```

   Variables d'environnement : `PORT` (8080 par défaut), `DATABASE_URL` (format `postgresql://utilisateur:motdepasse@hôte[:port]/base?sslmode=require`, celui de Neon), `ALLOWED_ORIGINS` (origines du front séparées par des virgules, sans joker ; aucune par défaut).

3. **Front** (http://localhost:4200, webservice attendu sur http://localhost:8080, modifiable par `API_BASE_URL`), dans `frontend/` :

   ```bash
   npm ci
   ```

   ```bash
   npm start
   ```

4. **Utilisation** : ouvrir http://localhost:4200, se connecter avec un pseudo et un nom d'équipe en cochant « Je suis l'animateur », ouvrir un sprint dans le bloc Pilotage. Pour voir le partage entre postes sur une seule machine, ouvrir une **fenêtre de navigation privée** (ou un autre navigateur) et s'y connecter comme membre de la même équipe : son vote apparaît aussitôt dans les Résultats de l'animateur, et l'ouverture, le commentaire, l'échelle ou la clôture faits par l'animateur apparaissent aussitôt chez le membre. Deux onglets d'une même fenêtre partagent la session : ils montrent la même personne.

### Vérifications avant un push

Contrat, dans `contract/` :

```bash
npm ci && npm run format:check && npm run validate && npm test
```

Blueprint Render et contrôle après déploiement (`deploy/`), toujours dans `contract/` (Node 24) :

```bash
npx prettier --config .prettierrc --check ../deploy && node --test "../deploy/*.test.mjs"
```

Webservice, dans `backend/` (Spotless, Error Prone, tests, couverture ; `./mvnw spotless:apply` corrige le format). Les tests démarrent PostgreSQL 17 avec Docker (Testcontainers) ; sans Docker, `TEST_DATABASE_URL` désigne une base jetable, où Flyway applique les migrations :

```bash
TEST_DATABASE_URL=postgresql://tf:tf@localhost:5432/team_feelings_test ./mvnw -B verify
```

Front, dans `frontend/` (les tests unitaires vérifient aussi que la charte reprend les variables de `web/style.css`) :

```bash
npm run lint && npm run format:check && npm test && npm run build:e2e
```

E2e du front sur Chromium, Firefox et WebKit, avec un webservice simulé (connexion, webservice injoignable, WebSocket perdu, réveil du service), après `npx playwright install chromium firefox webkit` :

```bash
npm run e2e
```

**Parcours de bout en bout** (`frontend/e2e-journeys/`) : le vrai webservice et le front construit, sur une base PostgreSQL dédiée, avec deux postes simulés par deux contextes de navigateur. Ils reprennent les vérifications du parcours du prototype (dont l'absence de défilement à 1366 × 600 et 390 × 844) et les scénarios de mise à jour entre postes. La configuration Playwright démarre elle-même le jar (port 8080) et le front construit (port 4301) ; le port 8080 doit donc être libre. Préparation, dans `backend/` puis dans `frontend/` :

```bash
./mvnw -B package -DskipTests
```

```bash
npm run build:e2e
```

Puis, dans `frontend/`, avec une base vide ou réservée aux parcours (chaque test crée ses propres équipes) :

```bash
JOURNEYS_DATABASE_URL=postgresql://tf:tf@localhost:5432/team_feelings_e2e npm run e2e:journeys
```

Avec un Chromium déjà installé (par exemple en session Claude Code dans le cloud), sur ce seul navigateur :

```bash
PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium JOURNEYS_DATABASE_URL=postgresql://tf:tf@localhost:5432/team_feelings_e2e npm run e2e:journeys -- --project chromium
```

### Intégration continue et sécurité

À chaque pull request et à chaque push sur `main` : `ci.yml` (jobs `openspec`, `store` et `e2e` du prototype ; `contract`, avec les tests du blueprint Render et de `deploy/smoke.mjs`, `backend` avec PostgreSQL 17 et l'image Docker démarrée sous un UID arbitraire en lecture seule, `frontend` avec l'e2e sur trois navigateurs, `journeys` avec les parcours de bout en bout sur le vrai webservice et PostgreSQL 17), `codeql.yml`, `gitleaks.yml`, `dependency-review.yml` (PR seulement) et `actionlint.yml`. Dependabot couvre `/`, `/frontend`, `/contract`, `/backend` (Maven et Docker) et les actions.

### Réglages GitHub à activer à la main

Dans *Settings* du dépôt, menu **Advanced Security** :

1. **Dependabot** : activer *Dependabot alerts* et *Dependabot security updates*.
2. **Code scanning** : laisser *CodeQL analysis* en configuration avancée (le workflow `codeql.yml`). Si la configuration par défaut est activée, la désactiver, sinon les deux entrent en conflit.
3. **Secret Protection** (ou *Secret scanning*) : l'activer, puis activer **Push protection**. Un secret détecté se révoque d'abord, puis se retire du dépôt.
4. **Branches → règle de protection de `main`** : exiger une pull request, et que les contrôles passent avant le merge : `openspec`, `store`, `e2e`, `contract`, `backend`, `frontend`, `journeys`, `Analyze (actions)`, `Analyze (java-kotlin)`, `Analyze (javascript-typescript)`, `Gitleaks`, `Dependency Review` et `actionlint`.

## Développement avec OpenSpec

Ce dépôt utilise [OpenSpec](https://github.com/Fission-AI/OpenSpec) (développement piloté par les specs), intégré à Claude Code. Les artefacts sont rédigés en français (voir `openspec/config.yaml`).

Workflow (skills Claude Code, dans `.agents/skills/`, liés depuis `.claude/skills/`) :

0. `/openspec-onboard` *(optionnel)* — tutoriel guidé : un cycle complet commenté sur le code du projet
1. `/openspec-explore` *(optionnel)* — explorer une idée avant de s'engager
2. `/openspec-propose "mon idée"` — créer un changement : proposition, design, tâches et deltas de specs dans `openspec/changes/<nom>/`
3. `/openspec-update-change` — ajuster le changement si besoin
4. `/openspec-apply-change` — implémenter les tâches
5. `/openspec-verify-change` — vérifier que l'implémentation correspond aux specs, au design et aux tâches
6. `/openspec-archive-change` — archiver le changement terminé et fusionner ses specs dans `openspec/specs/`

Installation de la CLI : `npm install -g @fission-ai/openspec@latest` (commandes utiles : `openspec list`, `openspec show`, `openspec validate`).
