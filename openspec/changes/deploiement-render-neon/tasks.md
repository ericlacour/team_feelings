# Tasks

## 1. Chaîne Neon acceptée telle quelle (`backend/`)

- [ ] 1.1 `DatabaseUrlConfig` retire le paramètre `channel_binding` de la chaîne et garde tous les autres (`sslmode=require` compris) (D2) — vérif : tests JUnit (chaîne Neon complète avec `&channel_binding=require` → URL JDBC sans ce paramètre et avec `sslmode=require` ; paramètre seul ou en premier ; chaîne sans paramètre inchangée) ; `./mvnw -B verify` passe

## 2. Attente du réveil du service (`frontend/`, spec `disponibilite-service`)

- [ ] 2.1 `ServerWakeService` : interrogation de `/api/health` toutes les 3 s (10 s maximum chacune), état `checking` → `waking` après 1 s → `ready` sur un 200, `unavailable` après 3 min, « Réessayer » relance un cycle ; erreurs réseau, délais dépassés et 5xx jamais affichés (D3) — vérif : tests Vitest à horloge simulée, un par scénario des deux exigences (service disponible en moins d'1 s sans écran, en veille 50 s, aucune réponse au bout de 3 min et plus aucune interrogation ensuite, nouvel essai réussi)
- [ ] 2.2 Écran de réveil à la racine (`App`) à la place du `router-outlet` tant que l'état n'est pas `ready` ; textes « Réveil du service… », « Ça peut prendre jusqu'à 2 minutes. », « Le service ne répond pas. », « Réessayer » dans `messages.fr.ts` ; styles globaux (D3) — vérif : tests de composant (textes, bouton, rôle `status`) ; e2e simulé sur trois navigateurs : `/api/health` en 503 puis 200 → écran de réveil puis connexion ; rechargement de `/equipe` pendant la veille → écran équipe sans reconnexion ; axe sans violation sur l'écran de réveil ; parcours `e2e:journeys` toujours verts ; couverture au-dessus des seuils

## 3. Blueprint Render et contrôles (`deploy/`)

- [ ] 3.1 `deploy/render.yaml` : services `team-feelings-api` (Docker, `backend`, Francfort, gratuit, `/api/health`, déploiement manuel, `DATABASE_URL` et `ALLOWED_ORIGINS` en `sync: false`) et `team-feelings-app` (statique, `frontend`, `npm ci && npm run build`, `dist/frontend/browser`, `API_BASE_URL` en `sync: false`, `NODE_VERSION` 24.15.0, réécriture `/*` → `/index.html`, trois en-têtes de sécurité) (D1) — vérif : `deploy/render.test.mjs` (D5) vert avec `node --test deploy/`, et rouge si l'on modifie le chemin de santé, le dossier publié ou la version de Node
- [ ] 3.2 `deploy/smoke.mjs` : attente du réveil, puis santé, CORS (origine du front acceptée, autre origine refusée), WebSocket (`4404` avec l'origine du front, refus avec une autre), `config.json`, réécriture de `/equipe`, CSP et en-têtes ; message de cause probable et code 1 au premier échec (D4) — vérif : tests `node --test` des fonctions de vérification (réponses conformes et chaque cas d'échec) ; exécution contre le jar et le front construit en local (`ALLOWED_ORIGINS` = adresse du front) : tous les contrôles OK, puis échec attendu avec une mauvaise `--app`
- [ ] 3.3 Tests de `deploy/` dans le job `contract` de `ci.yml` — vérif : `actionlint` sans erreur ; job vert sur la PR

## 4. Documentation

- [ ] 4.1 `deploy/README.md` : tableau des éléments (service, adresse visée) ; règles d'usage (données non confidentielles, nom d'équipe peu devinable, notes lisibles par l'administrateur de la base, sauvegardes) ; offres gratuites et mises en veille ; pas à pas Neon (compte, projet `team-feelings`, PostgreSQL 17, Francfort, connexion directe sans pooler, chaîne à garder hors du dépôt) ; pas à pas Render (blueprint, ou à la main champ par champ) ; liaison des adresses ; vérification (`smoke.mjs`, essai à deux postes, rechargement de `/equipe`) ; mises à jour (API puis front, hors rétro, retour arrière) ; dépannage (symptôme → cause) ; fuite de la chaîne Neon (D6) — vérif : chaque valeur citée (noms de services, chemins, variables, version de Node) correspond à `render.yaml` ; commandes de vérification exécutées telles quelles en local
- [ ] 4.2 `README.md` : statut des versions (la nouvelle version en ligne devient la version à utiliser, le prototype reste disponible jusqu'à son retrait), lien vers `deploy/README.md`, mention de `deploy/` dans l'organisation du dépôt — vérif : liens valides ; `npm run spec` passe

## 5. Vérification d'ensemble

- [ ] 5.1 Rejouer toutes les vérifications locales (contrat, webservice, front, e2e simulé, parcours, `node --test deploy/`) — vérif : tout passe en local, CI verte sur la PR

## 6. Mise en ligne (actions de l'utilisateur, guidées par `deploy/README.md`)

- [ ] 6.1 Projet Neon `team-feelings` créé (PostgreSQL 17, Francfort), chaîne de connexion directe rangée dans un gestionnaire de mots de passe — vérif : l'utilisateur confirme ; la chaîne n'apparaît nulle part dans le dépôt (Gitleaks vert)
- [ ] 6.2 Services Render `team-feelings-api` et `team-feelings-app` créés par le blueprint, variables saisies et adresses reliées — vérif : `node deploy/smoke.mjs --api … --app …` affiche tous les contrôles OK (sortie transmise par l'utilisateur)
- [ ] 6.3 Essai réel : deux postes connectés à la même équipe, ouverture d'un sprint, votes, clôture, résultats, rechargement de `/equipe` — vérif : l'utilisateur confirme que tout se met à jour sans rechargement ; adresse du front notée dans `deploy/README.md`

## Workflow follow-up

- Vérifier avec `/openspec-verify-change`, puis archiver avec `/openspec-archive-change` une fois la mise en ligne confirmée.
- Changes suivants : `historique-sprints-importe` (adapté aux identifiants opaques : `PUT /api/teams/{teamId}/history`), puis retrait du prototype `web/`.
