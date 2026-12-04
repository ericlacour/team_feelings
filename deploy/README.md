# Mise en ligne (Render et Neon)

L'application est hébergée sur **Render** (front et webservice) et sa base sur **Neon** (change
`deploiement-render-neon`, design D1 à D6). Ce guide décrit, dans l'ordre, les actions à faire dans
ces deux services, avec les valeurs exactes à saisir et le résultat attendu à chaque étape.

| Élément            | Service                                                        | Adresse visée                                                      |
| ------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------ |
| Front Angular      | Render, Static Site `team-feelings-app`                        | https://team-feelings-app.onrender.com (celle à donner à l'équipe) |
| Webservice         | Render, Web Service Docker `team-feelings-api`                 | https://team-feelings-api.onrender.com                             |
| Base PostgreSQL 17 | Neon, projet `team-feelings`, AWS Europe Central 1 (Frankfurt) | Connexion directe, sans `-pooler`                                  |

Render fixe l'adresse `*.onrender.com` d'un service quand il le crée. Si le nom est déjà pris par
quelqu'un d'autre, l'adresse obtenue reçoit un suffixe (par exemple
`team-feelings-api-x1y2.onrender.com`) : il faut alors reporter l'adresse réelle partout où ce guide
cite l'adresse visée (étape 3 et commande de l'étape 4). Un changement de nom ultérieur ne modifie
pas l'adresse.

[`render.yaml`](render.yaml) décrit les deux services. Sa cohérence avec le dépôt (route de santé du
contrat, dossier publié par Angular, version de Node, variables secrètes) est vérifiée en CI par
[`render.test.mjs`](render.test.mjs).

**Rien ne se déploie tout seul** : ni un merge sur `main`, ni une étiquette. Chaque mise en ligne est
lancée à la main dans Render, en dehors des rétrospectives. Aucun secret n'est donc stocké dans
GitHub.

## Règles d'usage

- **Pas de données confidentielles** : le site est public, sans authentification, et les données
  sont chez des fournisseurs tiers (Render, Neon). Rien de confidentiel dans les commentaires de
  sprint.
- **Nom d'équipe peu devinable** : quiconque connaît l'adresse du front et le nom de l'équipe peut
  la rejoindre. Préférer `Licorne-7f3k` à `Licorne`.
- **Anonymat** : l'anonymat des résultats vaut pour l'écran (aucun résultat chiffré avant la
  clôture ni sous 3 votes). La base contient les notes par pseudo : elles sont lisibles par qui
  administre le projet Neon.
- **Sauvegardes** : l'offre gratuite de Neon ne restaure que les **6 dernières heures**. Un export
  de l'historique arrivera avec le change `historique-sprints-importe` ; d'ici là, la perte d'un
  historique de ressentis est un risque accepté.
- **Avant une mise à jour** : vérifier dans _Security → Dependabot alerts_ et _Security → Code
  scanning_ du dépôt qu'aucune alerte haute ou critique n'est ouverte.
- **Mettre à jour en dehors des rétrospectives** : un redéploiement coupe les connexions en cours
  (les écrans ouverts se reconnectent seuls, mais autant l'éviter pendant un vote).

## Offres gratuites et mises en veille

|                            | Limites                                                                     | Mise en veille                                                                                   |
| -------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Neon (Free)                | 0,5 Go par projet, 100 heures de calcul par mois, restauration sur 6 heures | Après 5 minutes sans requête ; réveil automatique en moins d'une seconde à la connexion suivante |
| Render (Web Service, Free) | 512 Mo de mémoire, 750 heures d'instance par mois                           | Après environ 15 minutes sans trafic ; réveil en une minute environ                              |
| Render (Static Site)       | 100 Go de bande passante par mois                                           | Aucune                                                                                           |

Pendant le réveil du webservice, le front affiche « Réveil du service… » et « Ça peut prendre
jusqu'à 2 minutes. », puis l'écran demandé dès que le webservice répond (session conservée). Au
bout de 3 minutes sans réponse, il affiche « Le service ne répond pas. » et un bouton
« Réessayer ». **Conseil** : ouvrir l'application quelques minutes avant la rétrospective.

Pendant une rétrospective, le message `tick` envoyé toutes les 5 secondes sur le WebSocket garde le
webservice éveillé. Le pool de connexions (5 connexions) valide chaque connexion avant usage, ce
qui couvre la mise en veille de Neon.

## 1. Créer la base sur Neon

1. Créer un compte sur https://neon.com (GitHub, Google ou e-mail, sans carte bancaire).
2. Créer le projet (**New Project**) :
   - **Project name** : `team-feelings` ;
   - **Postgres version** : **17** (la version de la CI) ;
   - **Cloud provider** : AWS ;
   - **Region** : **AWS Europe Central 1 (Frankfurt)**, comme le webservice.

   Le nom de base (`neondb`) et le rôle (`neondb_owner`) proposés par défaut conviennent.

3. Récupérer la chaîne de connexion : bouton **Connect** du tableau de bord du projet, puis
   **désactiver « Connection pooling »**. L'hôte ne doit pas contenir `-pooler` : avec la connexion
   directe, les migrations Flyway et les requêtes préparées fonctionnent sans précaution, et le
   webservice a déjà son propre pool de 5 connexions.

   La chaîne a cette forme ; **la copier telle quelle**, sans rien retirer :

   ```
   postgresql://neondb_owner:MOTDEPASSE@ep-xxxx-yyyy.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
   ```

   Le webservice retire lui-même `channel_binding`, que le pilote JDBC ne connaît pas sous ce nom ;
   `sslmode=require` est conservé, la connexion reste chiffrée.

4. La ranger dans un gestionnaire de mots de passe. **Elle ne va jamais dans le dépôt**, ni dans un
   ticket, ni dans une conversation : Gitleaks la détecterait en CI, et un secret poussé doit être
   révoqué (voir [Chaîne Neon exposée](#chaîne-neon-exposée)).

Résultat attendu : le projet `team-feelings` apparaît dans Neon, sans aucune table. Les tables sont
créées par les migrations Flyway au premier démarrage du webservice.

## 2. Créer les services sur Render

Créer un compte sur https://render.com (sans carte bancaire pour les offres gratuites) et y relier
son compte GitHub, avec l'accès au dépôt `team_feelings` (**Account Settings → GitHub**, ou à la
première création de service).

### Avec le blueprint (recommandé)

1. **New + → Blueprint**.
2. Choisir le dépôt `team_feelings`, branche `main`.
3. **Blueprint Path** : `deploy/render.yaml`.
4. **Blueprint Name** : `team-feelings`.
5. Render liste les deux services (`team-feelings-api`, `team-feelings-app`) et demande les trois
   variables `sync: false` :

   | Variable          | Service             | Valeur                                                                                     |
   | ----------------- | ------------------- | ------------------------------------------------------------------------------------------ |
   | `DATABASE_URL`    | `team-feelings-api` | La chaîne Neon de l'étape 1, telle quelle                                                  |
   | `ALLOWED_ORIGINS` | `team-feelings-api` | `https://team-feelings-app.onrender.com` (adresse du front, sans `/` final)                |
   | `API_BASE_URL`    | `team-feelings-app` | `https://team-feelings-api.onrender.com` (adresse de l'API, en `https://`, sans `/` final) |

6. **Apply**.

Résultat attendu, après quelques minutes (la construction de l'image Docker est la plus longue,
5 à 10 minutes sur l'offre gratuite) :

- `team-feelings-api` est **Live** ; ses journaux (**Logs**) montrent les migrations Flyway puis
  `Started TeamFeelingsApplication` ;
- `team-feelings-app` est **Live** ; la fin de son build affiche
  `index.html : CSP = default-src 'self'; connect-src 'self' https://team-feelings-api.onrender.com wss://team-feelings-api.onrender.com`.

Si l'une des adresses affichées en haut de la page d'un service n'est pas l'adresse visée, passer à
l'étape 3 avant de vérifier.

### À la main (si le blueprint n'est pas utilisable)

**Web Service** (**New + → Web Service**, dépôt `team_feelings`) :

| Champ                        | Valeur                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Name                         | `team-feelings-api`                                                                                          |
| Language                     | **Docker**                                                                                                   |
| Branch                       | `main`                                                                                                       |
| Region                       | **Frankfurt (EU Central)**                                                                                   |
| Root Directory               | `backend` (_Dockerfile Path_ et _Docker Build Context Directory_ : valeurs par défaut)                       |
| Instance Type                | **Free**                                                                                                     |
| Environment Variables        | `DATABASE_URL` et `ALLOWED_ORIGINS`, valeurs du tableau ci-dessus (ne pas définir `PORT`, fourni par Render) |
| Advanced → Health Check Path | `/api/health`                                                                                                |
| Advanced → Auto-Deploy       | **Off**                                                                                                      |

**Static Site** (**New + → Static Site**, dépôt `team_feelings`) :

| Champ                 | Valeur                                                                                                |
| --------------------- | ----------------------------------------------------------------------------------------------------- |
| Name                  | `team-feelings-app`                                                                                   |
| Branch                | `main`                                                                                                |
| Root Directory        | `frontend`                                                                                            |
| Build Command         | `npm ci && npm run build`                                                                             |
| Publish Directory     | `dist/frontend/browser` (relatif à `frontend`)                                                        |
| Environment Variables | `API_BASE_URL` (valeur du tableau ci-dessus) et `NODE_VERSION` = `24.15.0`                            |
| Auto-Deploy           | **Off**                                                                                               |
| Redirects/Rewrites    | Source `/*`, Destination `/index.html`, Action **Rewrite**                                            |
| Headers (chemin `/*`) | `X-Content-Type-Options` = `nosniff` ; `X-Frame-Options` = `DENY` ; `Referrer-Policy` = `no-referrer` |

Sans la règle _Rewrite_, recharger `/equipe` ou `/connexion` renvoie une erreur 404. Sans
`API_BASE_URL`, ou avec une adresse en `http://`, le build échoue volontairement avec le message
`API_BASE_URL est obligatoire…` ou `API_BASE_URL doit être une origine https sans chemin`.

## 3. Relier le front et l'API

Chaque service doit connaître l'adresse **exacte** de l'autre, telle qu'affichée en haut de sa page
Render (`https://`, sans `/` final). Si les deux adresses obtenues sont les adresses visées et ont
été saisies à l'étape 2, il n'y a rien à faire. Sinon :

- `team-feelings-api` → **Environment** → `ALLOWED_ORIGINS` = adresse réelle du front, puis
  **Save, rebuild, and deploy** ;
- `team-feelings-app` → **Environment** → `API_BASE_URL` = adresse réelle de l'API, puis **Manual
  Deploy → Clear build cache & deploy** : la valeur est figée au build, dans `config.json` et dans la
  CSP de `index.html`.

`ALLOWED_ORIGINS` accepte plusieurs origines séparées par des virgules (par exemple pour un futur
nom de domaine) ; un `*` ou un chemin empêchent le webservice de démarrer, avec le message
`ALLOWED_ORIGINS : origine invalide …` dans ses journaux.

## 4. Vérifier

### Contrôle automatique

Depuis un poste avec Node 24 et une copie du dépôt (aucune installation nécessaire), en reportant
les adresses réelles si elles diffèrent :

```bash
node deploy/smoke.mjs --api https://team-feelings-api.onrender.com --app https://team-feelings-app.onrender.com
```

Le script attend d'abord le réveil du webservice (3 minutes au plus), puis vérifie, sans créer
aucune donnée :

1. la santé du webservice (`/api/health` répond `{"status":"UP"}`) ;
2. CORS : l'adresse du front est acceptée, une autre origine est refusée ;
3. WebSocket : une connexion depuis l'adresse du front à une équipe inexistante est acceptée puis
   fermée avec le code `4404` ; depuis une autre origine, elle est refusée ;
4. le front : `config.json` indique l'adresse de l'API, `/equipe` sert l'application (réécriture),
   la CSP autorise l'API en `https` et `wss`, et les trois en-têtes de sécurité sont présents.

Résultat attendu :

```
API : https://team-feelings-api.onrender.com
Front : https://team-feelings-app.onrender.com
OK     santé du webservice
OK     CORS : origine du front acceptée
OK     CORS : autre origine refusée
OK     WebSocket : origine du front acceptée
OK     WebSocket : autre origine refusée
OK     front : config.json
OK     front : /equipe, CSP et en-têtes
Tous les contrôles sont OK.
```

Au premier échec, le script affiche `ÉCHEC`, le contrôle concerné et la cause probable, puis
s'arrête avec le code 1. La cause renvoie au [tableau de dépannage](#dépannage).

### Essai réel, à deux postes

1. Ouvrir l'adresse du front sur deux postes (ou deux navigateurs différents).
2. Sur le premier, se connecter à une équipe de test (par exemple `Essai-mise-en-ligne`) en cochant
   « Je suis l’animateur » ; sur le second, se connecter à la même équipe avec un autre pseudo.
3. L'animateur ouvre un sprint : il apparaît sur le second poste sans recharger.
4. Voter sur les deux postes, puis l'animateur clôt le sprint : les résultats s'affichent des deux
   côtés.
5. Recharger `/equipe` (F5) sur un poste : l'écran de l'équipe se réaffiche sans reconnexion.

L'équipe d'essai reste dans la base ; elle ne gêne pas l'équipe réelle, qui utilise un autre nom.

### Annoncer

Communiquer à l'équipe l'adresse du front et le nom d'équipe choisi (peu devinable). Le prototype
`web/` reste disponible jusqu'à son retrait.

## Dépannage

| Symptôme (sortie de `smoke.mjs`, console du navigateur ou journaux Render)                        | Cause probable et correction                                                                              |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `aucune réponse` sur la santé, ou « Le service ne répond pas. » dans le front                     | Webservice non déployé, en échec ou mauvaise adresse : voir **Events** et **Logs** de `team-feelings-api` |
| `DATABASE_URL invalide …` dans les journaux de l'API                                              | Chaîne mal copiée (espace, guillemets, chaîne tronquée) : la recopier depuis Neon                         |
| `Connection refused`, `password authentication failed` ou `The connection attempt failed`         | Chaîne d'un autre projet, mot de passe réinitialisé, ou hôte avec `-pooler` : reprendre l'étape 1         |
| `CORS refusé pour …` ou `WebSocket refusé avec l'origine du front` ; erreur CORS dans la console  | `ALLOWED_ORIGINS` n'est pas exactement l'adresse du front (`/` final, `http://`, faute de frappe)         |
| `CORS accepté pour une origine inconnue` ou `WebSocket accepté avec une origine inconnue`         | `ALLOWED_ORIGINS` contient une autre origine que celle du front : n'y laisser que les adresses utiles     |
| `config.json du front indique …` ; `Refused to connect` (Content Security Policy) dans la console | `API_BASE_URL` n'est pas l'adresse de l'API : la corriger, puis **Clear build cache & deploy** du front   |
| `CSP du front … différente`                                                                       | Front construit avant la correction d'`API_BASE_URL` : **Clear build cache & deploy** du front            |
| `/equipe répond 404` ; 404 en rechargeant une page                                                | Règle _Rewrite_ `/*` → `/index.html` absente du front                                                     |
| `En-têtes absents ou différents`                                                                  | En-têtes de sécurité absents de **Settings → Headers** du front                                           |
| Build du front en échec : `API_BASE_URL est obligatoire` ou `doit être une origine https`         | `API_BASE_URL` absente ou en `http://`                                                                    |
| L'API redémarre seule (`Out of memory` ou `exited` dans **Events**)                               | Mémoire de 512 Mo dépassée : noter l'heure et les journaux, et ouvrir un ticket                           |

## Mettre à jour

Après un merge sur `main`, en dehors des rétrospectives :

1. `team-feelings-api` → **Manual Deploy → Deploy latest commit**. Les migrations Flyway
   s'appliquent à son démarrage ; attendre **Live**.
2. `team-feelings-app` → **Manual Deploy → Deploy latest commit**.
3. Relancer `node deploy/smoke.mjs …` (étape 4).

Toujours l'API d'abord : le front suit le contrat du webservice déployé.

**Retour arrière** :

- mise à jour défaillante : **Events** du service → **Rollback** sur le déploiement précédent ;
- une migration Flyway ne se défait pas : une migration risquée doit pouvoir être compensée par une
  migration suivante ;
- mise en ligne abandonnée : **Settings → Suspend Service** sur les deux services, sans perte des
  données Neon. L'équipe continue avec le prototype `web/`.

## Chaîne Neon exposée

Si la chaîne de connexion a fuité (poussée dans le dépôt, collée dans un ticket ou une conversation) :

1. Neon → projet `team-feelings` → **Roles** → `neondb_owner` → **Reset password**.
2. Copier la nouvelle chaîne (**Connect**, sans pooling).
3. Render → `team-feelings-api` → **Environment** → `DATABASE_URL` = nouvelle chaîne → **Save,
   rebuild, and deploy**.
4. Relancer `node deploy/smoke.mjs …`.
5. Si la chaîne a été poussée dans le dépôt, la réinitialisation suffit à la rendre inutilisable ;
   la retirer de l'historique n'est pas nécessaire, mais le commit doit être signalé.
