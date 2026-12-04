# Design

## Context

Voir `proposal.md` pour la motivation. État actuel, utile aux décisions :

- **Webservice** (`backend/`) :
  - `Dockerfile` en deux étapes (Temurin 25), UID arbitraire, écriture limitée à `/tmp`, journaux JSON ;
  - configuration par variables d'environnement : `PORT`, `DATABASE_URL` au format Neon (converti par `DatabaseUrlConfig`), `ALLOWED_ORIGINS` (CORS et WebSocket, sans joker) ;
  - `GET /api/health` ; migrations Flyway appliquées au démarrage ; pool Hikari de 5 connexions, validées avant usage ;
  - canal `/ws/teams/{teamId}` avec `tick` toutes les 5 s. Le temps réel est tenu en mémoire : une seule instance.
- **Front** (`frontend/`) :
  - `npm run build` exige `API_BASE_URL` en `https://`, l'écrit dans `config.json` et l'injecte dans la CSP (`connect-src` : l'API en `https` et `wss`) ;
  - sortie dans `dist/frontend/browser` ; routes `/connexion` et `/equipe`, gérées côté client ;
  - appels REST abandonnés au bout de 15 s (`API_TIMEOUT_MS`).
- **Modèle** : `priorisation-epic` est déployé de la même façon (blueprint `deploy/render.yaml`, guide `deploy/README.md`, Neon à Francfort, déploiement manuel, écran de réveil). Ce change en reprend la forme et les réglages éprouvés.
- **Offres gratuites** :
  - Render : web service de 512 Mo, mis en veille après environ 15 minutes sans trafic, réveil en une minute environ ; site statique sans veille ;
  - Neon : 0,5 Go, mise en veille après 5 minutes, réveil en moins d'une seconde, restauration limitée à quelques heures.

## Goals / Non-Goals

**Goals:**
- **Mise en ligne reproductible** : tout ce qui peut être décrit dans le dépôt l'est (blueprint, guide, contrôle après déploiement) ; l'utilisateur n'a que des valeurs à saisir et des boutons à cliquer, dans un ordre donné.
- **Aucun secret dans le dépôt ni dans GitHub** : la chaîne Neon n'existe que dans Neon, dans Render et dans le gestionnaire de mots de passe de l'utilisateur.
- **Contrôle après chaque mise en ligne en une commande**, sans créer de donnée visible par l'équipe.

**Non-Goals:**
- Déploiement automatique (workflow GitHub, *deploy hook*, `autoDeployTrigger` sur commit) : aucun secret GitHub tant que le déploiement reste manuel.
- Haute disponibilité, plusieurs instances, relais du temps réel (`LISTEN/NOTIFY`).
- Nom de domaine personnalisé, Cloudflare.
- Sauvegarde automatisée de la base (pas d'export dans l'application pour l'instant).

## Decisions

### D1 : Blueprint Render, repris de `priorisation-epic`

`deploy/render.yaml` décrit deux services, tous deux en région `frankfurt`, en offre `free`, avec `autoDeployTrigger: "off"`.

- **`team-feelings-api`** : `runtime: docker`, `rootDir: backend`, `healthCheckPath: /api/health`. Variables `DATABASE_URL` et `ALLOWED_ORIGINS` en `sync: false` : Render les demande à la création et elles ne sont jamais écrites dans le dépôt. `PORT` est fourni par Render.
- **`team-feelings-app`** : `runtime: static`, `rootDir: frontend`, `buildCommand: npm ci && npm run build`, `staticPublishPath: ./dist/frontend/browser`.
  - Variables : `API_BASE_URL` en `sync: false`, `NODE_VERSION` fixée à la version minimale de `engines` (24.15.0).
  - Réécriture `/*` vers `/index.html`, pour que le rechargement de `/connexion` ou `/equipe` fonctionne.
  - En-têtes `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`.

Adresses visées : `https://team-feelings-api.onrender.com` et `https://team-feelings-app.onrender.com`. Render fixe l'adresse à la création : si le nom est déjà pris ailleurs, l'adresse obtenue diffère, et le guide dit où la reporter.

*Alternatives écartées* :
- **Image publiée sur un registre et déployée par Render** : plus de pièces (registre, jeton) pour aucun gain avec un seul service.
- **Front servi par le webservice** (un seul service) : il perdrait le site statique sans veille et la CSP stricte déjà en place ; il mêlerait aussi les deux cycles de mise à jour.

### D2 : Neon, connexion directe, chaîne acceptée telle quelle

- **Projet Neon** : `team-feelings`, PostgreSQL 17 (la version de la CI), région AWS Europe Central 1 (Francfort), proche de l'API.
- **Connexion directe** (sans `-pooler`) : Flyway et les requêtes préparées fonctionnent sans précaution, et l'application a déjà son propre pool de 5 connexions.
- **Chaîne collée sans retouche** : Neon ajoute `&channel_binding=require` à la chaîne qu'il fournit. Le pilote JDBC attend ce réglage sous un autre nom (`channelBinding`), et `priorisation-epic` demande de le retirer à la main.
  - `DatabaseUrlConfig` retire désormais ce paramètre lors de la conversion ; tous les autres paramètres sont conservés.
  - `sslmode=require` reste exigé, donc la connexion reste chiffrée.
  - Ce retrait supprime une étape manuelle sujette à erreur.
- *Alternative écartée* : traduire le paramètre en `channelBinding=require`. C'est plus strict, mais cela dépend de la version du pilote et ne se teste pas en CI sans un serveur TLS avec SCRAM. On pourra y revenir si le besoin apparaît.

### D3 : Attente du réveil du service (spec `disponibilite-service`)

Les valeurs sont celles de `priorisation-epic` : interrogation toutes les 3 s, 10 s maximum par interrogation, écran affiché après 1 s, abandon au bout de 3 minutes.

- **`ServerWakeService`** :
  - interroge `GET {apiBaseUrl}/api/health` ;
  - ne retient comme réponse que le statut 200 ; une erreur réseau, un délai dépassé ou une autre réponse (Render peut retenir la requête ou renvoyer une erreur pendant le réveil) fait recommencer l’interrogation ;
  - expose un état en signal : `checking`, `waking`, `unavailable` ou `ready`.
- **Racine (`App`)** : elle démarre ce service. Tant que l'état n'est pas `ready`, elle affiche l'écran de réveil (`WakeScreenComponent`) à la place du `router-outlet`. La route demandée et la session (`localStorage`) sont donc conservées : un rechargement de `/equipe` pendant la veille aboutit à l'écran équipe.
- **Textes** : ajoutés à `messages.fr.ts`. Styles dans les feuilles globales, puisque la CSP interdit les styles de composant.
- **Délai des appels REST inchangé** (15 s) : une fois le service éveillé, il répond en quelques centaines de millisecondes. Pendant une rétro, le `tick` du WebSocket garde le service éveillé.
- *Alternative écartée* : allonger le délai des appels à plus d'une minute. La première connexion resterait sans explication pendant une minute, et l'écran équipe ne serait pas couvert.

### D4 : Contrôle après déploiement (`deploy/smoke.mjs`)

Script Node 24 sans dépendance, lancé avec deux arguments :

```bash
node deploy/smoke.mjs --api https://team-feelings-api.onrender.com --app https://team-feelings-app.onrender.com
```

Il attend d'abord le réveil (jusqu'à 3 minutes sur `/api/health`), puis vérifie :

1. **Santé** : `GET /api/health` répond 200 et `{"status":"UP"}`.
2. **CORS** : un préflight `OPTIONS` avec l'en-tête `Origin` du front est accepté (`Access-Control-Allow-Origin` égal à l'adresse du front) ; la même requête avec une autre origine ne l'est pas.
3. **WebSocket** : une connexion à `/ws/teams/{identifiant inexistant}` avec l'origine du front est acceptée, puis fermée avec le code `4404`. Ce contrôle prouve que le WebSocket traverse Render et que l'origine est admise, sans créer d'équipe. La même connexion avec une autre origine est refusée.
4. **Front** :
   - `GET {app}/config.json` contient `apiBaseUrl` égal à l'adresse de l'API ;
   - `GET {app}/equipe` renvoie `index.html` (réécriture active), avec une CSP qui autorise l'API en `https` et `wss` ;
   - les trois en-têtes de sécurité sont présents.

Chaque contrôle affiche OK ou la cause probable, reprise du tableau de dépannage du guide ; le code de sortie vaut 1 au premier échec. La logique de vérification (fonctions pures sur les réponses) est testée par `node --test` ; le script complet est exercé en local contre le jar et le front construit.

*Alternative écartée* : un contrôle qui crée une équipe de test. Il serait plus complet (écriture en base), mais laisserait une équipe visible dans la base de l'équipe réelle. Le démarrage de l'API valide déjà la connexion à la base et les migrations Flyway, et le contrôle de santé de Render ne passe qu'une fois l'application démarrée.

### D5 : Cohérence du blueprint vérifiée en CI

`deploy/render.test.mjs` (`node --test`, sans dépendance) lit `render.yaml` avec un petit analyseur limité au sous-ensemble YAML utilisé, ou avec des expressions ciblées. Il vérifie que :

- `healthCheckPath` correspond à la route de santé déclarée dans `contract/openapi.yaml` ;
- `staticPublishPath` correspond à la sortie du build Angular (`angular.json`) ;
- `NODE_VERSION` satisfait `engines.node` de `frontend/package.json` ;
- les variables `sync: false` sont exactement `DATABASE_URL`, `ALLOWED_ORIGINS` et `API_BASE_URL` ;
- aucune valeur ne ressemble à une chaîne de connexion.

Les tests de `deploy/` s'exécutent dans le job `contract` de `ci.yml`, qui a déjà Node et ne dépend pas d'autres outils.

### D6 : Guide utilisateur (`deploy/README.md`)

Il suit l'ordre des actions, chacune avec les valeurs exactes à saisir et le résultat attendu :

1. Créer la base Neon.
2. Créer les services Render (blueprint, ou à la main avec un tableau champ par champ).
3. Relier les deux adresses.
4. Vérifier avec `smoke.mjs` et dans le navigateur (deux postes).
5. Annoncer l'adresse à l'équipe.

S'y ajoutent les mises à jour (API puis front, en dehors des rétros), les règles d'usage, les limites des offres gratuites, un tableau de dépannage (symptôme → cause) et la conduite à tenir si la chaîne Neon fuit. Le `README.md` racine renvoie vers ce guide et indique la version à utiliser.

## Risks / Trade-offs

- **[Veille du webservice : jusqu'à une minute d'attente à la première ouverture]** → Écran « Réveil du service… » (D3) ; le guide conseille d'ouvrir l'application quelques minutes avant la rétro.
- **[Données sur des services tiers gratuits, sans authentification]** → Règles d'usage :
  - rien de confidentiel dans les commentaires ;
  - choisir un nom d'équipe peu devinable : quiconque connaît l'adresse et le nom d'équipe peut rejoindre l'équipe ;
  - la base contient les notes par pseudo, lisibles par qui administre Neon ; l'anonymat des résultats vaut pour l'écran, pas pour l'administrateur de la base.
- **[Restauration Neon limitée à quelques heures]** → Le guide le signale. Un export de l'historique arrivera avec `historique-sprints-importe` ; d'ici là, la perte d'un historique de ressentis est acceptée.
- **[Adresse `onrender.com` déjà prise]** → L'adresse réelle est reportée dans `ALLOWED_ORIGINS`, dans `API_BASE_URL` et dans la commande de `smoke.mjs` ; le guide dit où.
- **[Un redéploiement coupe les WebSocket]** → Mises à jour en dehors des rétros. Les écrans ouverts se reconnectent seuls et relisent l'état (déjà en place).
- **[Mémoire de 512 Mo]** → L'image limite le tas à 75 % de la mémoire (`MaxRAMPercentage`), la charge est d'une équipe ; le guide indique où lire les journaux Render en cas de redémarrage.
- **[Fuite de la chaîne Neon]** → Gitleaks et la push protection bloquent un push. Procédure : réinitialiser le mot de passe du rôle dans Neon, puis mettre à jour `DATABASE_URL` dans Render.

## Migration Plan

1. Fusionner ce change sur `main`. La CI est verte, et rien ne se déploie tout seul.
2. L'utilisateur suit `deploy/README.md` : projet Neon, blueprint Render, liaison des adresses, `smoke.mjs`, essai à deux postes.
3. La première mise en ligne part d'une base vide (aucune reprise du prototype, décision du change de parité). Flyway crée le schéma au premier démarrage de l'API.
4. L'adresse du front est communiquée à l'équipe. Le prototype `web/` reste disponible jusqu'à son retrait (change dédié).

**Retour arrière** :

- si la mise en ligne échoue ou déçoit, l'équipe continue avec le prototype ; il suffit de suspendre les deux services Render (*Suspend*), sans perte de données Neon ;
- pour une mise à jour défaillante, Render permet de redéployer le commit précédent (*Rollback*) ;
- une migration Flyway ne se défait pas : une migration risquée devra être réversible par une migration suivante.
