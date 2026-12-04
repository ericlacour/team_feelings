# Design

## Context

Voir `proposal.md` (Why). Points de départ :

- **Prototype** : `web/store.js` porte toutes les règles métier (normalisation `trim` + minuscules, bornes, clôture, seuil d'anonymat, conversion d'échelle, sprint précédent) et les messages d'erreur en français ; `web/app.js` porte l'affichage (jauge, humeur, tendance, jetons, compteur de caractères, confirmation de clôture) et la synchronisation entre onglets par l'événement `storage`. Le design archivé `saisie-ressenti-sprint` (D2, D3) esquissait les routes REST et les tables `team`, `sprint`, `feeling`.
- **Socle** (`socle-angular-java`) : webservice Spring Boot 4.2 hexagonal (`com.teamfeelings`), Flyway `V1`, `GET /api/health`, CORS limité à `ALLOWED_ORIGINS`, contrat OpenAPI 3.2 validé par `contract/scripts/validate.mjs`, front Angular 22 avec `config.json` et CSP (`connect-src` déjà ouvert à `ws(s)://`), charte reprise dans `frontend/src/styles/tokens.css`, CI par dossier.
- **Référence** : `priorisation-epic` (WebSocket brut sans STOMP, `asyncapi.yaml`, dépôts JDBC, `RestErrorHandler` en `application/problem+json`, parcours Playwright contre le vrai webservice dans un job `journeys`).

## Goals / Non-Goals

**Goals:**
- Comportement identique au prototype, au mot près pour les textes affichés, vérifié scénario par scénario.
- Règles métier et anonymat appliqués par le webservice : le front n'est jamais la seule barrière.
- Écritures concurrentes sûres : un vote reçu après la clôture est refusé, même à la milliseconde près.

**Non-Goals:**
- Plusieurs instances du webservice (le temps réel est tenu en mémoire d'une instance ; voir Risks).
- Contrôle du rôle d'animateur côté serveur : il reste déclaratif, comme l'exige la spec `connexion`.
- Toute évolution fonctionnelle du prototype `web/`.

## Decisions

### D1 : Identifiants opaques dans les URL, noms dans les corps

Les noms d'équipe et libellés de sprint sont libres (espaces, accents, `/`) : les mettre dans les chemins imposerait des encodages fragiles (`%2F` refusé par Tomcat). `PUT /api/teams` reçoit `{ "name" }` et renvoie l'équipe avec un `teamId` (128 bits aléatoires, base64url, 22 caractères, comme les sessions de `priorisation-epic`) ; les sprints ont un `sprintId` numérique. Routes :

| Opération (`store.js`) | Route |
|---|---|
| `joinTeam` | `PUT /api/teams` `{ name }` → `{ teamId, name, scale }` (créée si absente) |
| `getTeamState` | `GET /api/teams/{teamId}/state?pseudo=…` |
| `setScale` | `PUT /api/teams/{teamId}/scale` `{ scale }` |
| `openSprint` | `POST /api/teams/{teamId}/sprints` `{ label }` → `{ sprintId, label, closed }` (`closed` : libellé clos au passage ou `null`) |
| `closeSprint` | `POST /api/teams/{teamId}/sprints/current/close` → `{ label, votes }` |
| `setComment` | `PUT /api/teams/{teamId}/sprints/{sprintId}/comment` `{ comment }` |
| `saveFeeling` | `PUT /api/teams/{teamId}/sprints/{sprintId}/feelings` `{ pseudo, note }` |
| `listSprints` | `GET /api/teams/{teamId}/sprints` |
| `getSprintResults` | `GET /api/teams/{teamId}/sprints/{sprintId}/results` |

Le pseudo voyage dans le corps ou en paramètre de requête, jamais dans le chemin. La session du front conserve `teamId`, nom d'équipe, pseudo et rôle (`localStorage`, clé `team_feelings.session`) ; au rechargement, le front relit l'état de l'équipe (`GET /api/teams/{teamId}/state`) : une réponse `404` (équipe disparue) le ramène à la connexion. Il ne rappelle pas `PUT /api/teams`, qui recréerait silencieusement une équipe supprimée.

- *Alternative écartée* : `/teams/{name}` encodé, envisagé par `saisie-ressenti-sprint`. Plus lisible, mais fragile pour `/` et `%`, et un renommage futur d'équipe changerait toutes les URL.

### D2 : Modèle de données (`V2__equipes_sprints_ressentis.sql`)

```
team    (team_id varchar(22) PK, name varchar(40), name_key varchar(40) UNIQUE,
         scale int CHECK 3..10 DEFAULT 5, current_sprint_id bigint NULL, revision bigint, created_at)
sprint  (sprint_id bigserial PK, team_id FK, label varchar(30), label_key varchar(30),
         comment varchar(200) DEFAULT '', opened_at timestamptz, closed_at timestamptz NULL,
         UNIQUE (team_id, label_key))
feeling (sprint_id FK, pseudo varchar(40), pseudo_key varchar(40), note int CHECK >= 1,
         scale int CHECK 3..10, updated_at timestamptz, PRIMARY KEY (sprint_id, pseudo_key))
```

- Les clés `*_key` sont la normalisation du prototype (`trim`, puis minuscules en locale française) ; le texte saisi la première fois est conservé pour l'affichage.
- Un sprint est clos si `closed_at` est renseigné. Ouvrir un sprint renseigne `closed_at` du sprint en cours encore ouvert ; la règle « clos s'il n'est pas le sprint en cours » du prototype, qui couvrait ses anciennes données sans date, devient inutile.
- Les sprints sont classés par `opened_at` décroissant, puis `sprint_id` décroissant (même seconde).
- `revision` augmente à chaque écriture de l'équipe : elle sert au temps réel (D4).

### D3 : Domaine pur et écritures sérialisées par équipe

- `domain` (Java pur) : `Normalization`, `Team`, `Sprint`, `Feeling`, `ScaleConversion` (conversion linéaire), `SprintResults` (moyenne exacte, répartition arrondie au demi supérieur, votants triés sans accent ni casse, notes converties, seuil de 3 votes, masquage tant que le sprint est ouvert), et les erreurs métier portant les messages exacts de `store.js`. Tests JUnit sur chaque scénario chiffré des specs, et propriétés jqwik (une conversion conserve 1 et le maximum ; aucun agrégat n'est produit sous 3 votes ou pour un sprint ouvert).
- `application` : un cas d'usage par opération D1. Chaque écriture s'exécute dans une transaction qui verrouille d'abord la ligne `team` (`SELECT … FOR UPDATE`) : ouverture, clôture et vote d'une même équipe sont ainsi sérialisés, et un vote qui arrive après la clôture lit `closed_at` et est refusé (scénario « Vote envoyé après la clôture »).
- `adapter/out/persistence` : dépôts JDBC (`JdbcClient`), comme `priorisation-epic`.
- La réponse de `GET …/results` ne contient jamais l'association pseudo → note : `average` et `distribution` valent `null` sous le seuil ou pour un sprint ouvert, comme `computeResults`. `previous` donne le libellé et la moyenne (ou `null`) du sprint ouvert juste avant.
- Affichage calculé par le front à partir de ces données, comme dans `app.js` : jauge, humeur (seuils 0,2 / 0,4 / 0,6 / 0,8), tendance (écart des moyennes arrondies à une décimale), jetons.

### D4 : Temps réel par notification, puis relecture REST

Canal `/ws/teams/{teamId}` (WebSocket brut, origines limitées à `ALLOWED_ORIGINS`, messages entrants limités à 16 Ko). Après chaque écriture validée (après le commit), le webservice envoie à toutes les connexions de l'équipe `{ "type": "teamChanged", "revision": n }`. Chaque poste relit alors sa propre vue (`GET …/state`, et pour l'animateur `GET …/sprints` et `…/results`). À l'ouverture, le serveur envoie `teamChanged` avec la révision courante.

- **Pourquoi ne pas pousser l'état** : chaque poste a une vue différente (sa propre note ; résultats pour l'animateur). Pousser un état commun obligerait à dupliquer les règles d'anonymat dans le canal ; la notification garde ces règles à un seul endroit, les routes REST.
- **Vivacité**, reprise de `priorisation-epic` en plus simple : `tick` serveur toutes les 5 s, client qui se déclare déconnecté après 12 s de silence, affiche « Connexion perdue, reconnexion en cours… », puis se reconnecte immédiatement, après 1, 2, 4, 8 s, puis toutes les 10 s ; à la reconnexion, il relit sa vue (spec `partage-equipe`, « Reprise après une perte de connexion »). Équipe inconnue : fermeture `4404`, sans reconnexion.
- Pas de message entrant utile : le client n'écrit jamais par le WebSocket, toutes les écritures passent par REST.
- `contract/asyncapi.yaml` décrit le canal, `teamChanged` et `tick` ; `validate.mjs` le valide déjà quand il existe.
- *Alternative écartée* : rafraîchissement périodique (polling). Plus simple, mais latence ou charge plus élevée, et la décision de migration retenait le WebSocket.

### D5 : Erreurs

`RestErrorHandler` (repris de `priorisation-epic`) renvoie `application/problem+json` : `400` pour une saisie invalide, `404` pour une équipe ou un sprint inconnu, `409` pour un conflit d'état (sprint clos, libellé déjà utilisé par un sprint clos, aucun sprint ouvert). `detail` contient le message français de `store.js`, affiché tel quel par le front ; `messages.properties` en est le catalogue et les exemples `contract/examples/problem/` les reprennent. Les longueurs sont vérifiées après `trim`, comme dans le prototype.

### D6 : Front

- Routes `/connexion` et `/equipe` (garde : sans session, retour à `/connexion`). La page provisoire du socle disparaît ; l'indicateur de disponibilité du webservice devient un message d'erreur sur l'écran de connexion quand l'API ne répond pas.
- Services : `TeamApi` (appels REST, même interface que `store.js`), `TeamSocket` (D4), `SessionStore` (`localStorage`), et un état de l'écran en signaux.
- Composants autonomes : `LoginComponent`, `TeamComponent`, `FeelingCard`, `PilotageCard`, `ResultsCard` (`GaugeComponent` en SVG, humeur, tendance, jetons, votants). Les textes sont ceux de `app.js` et `index.html`, regroupés dans `messages.fr.ts`.
- Styles : les règles de `web/style.css` sont reprises dans `src/styles/` (feuilles globales, la CSP interdisant les styles en ligne), pour conserver la mise en page sans défilement à 1366 × 600 et 390 × 844.
- Confirmation de clôture : `window.confirm`, avec le texte du prototype (nombre de votes, seuil d'anonymat, caractère définitif).
- Champs : `maxlength` 40 (pseudo, équipe), 30 (libellé), 200 (commentaire, avec compteur « il reste n caractères »).

### D7 : Tests et parcours

- Chaque scénario des specs `connexion`, `pilotage-sprint`, `ressenti-sprint`, `resultats-sprint` et `partage-equipe` est couvert par au moins un test, au niveau le plus bas qui le prouve : domaine (règles et calculs), route REST (validations, codes, absence de note par pseudo dans les réponses), composant Angular (visibilité selon le rôle, textes), ou parcours navigateur (mise en page, temps réel). La correspondance scénario → test est tenue dans `tasks.md`.
- **Parcours de bout en bout** (`frontend/e2e-journeys/`, configuration Playwright dédiée, comme `priorisation-epic`) : vrai webservice (jar) sur PostgreSQL, front construit, Chromium, Firefox et WebKit. Ils reprennent les vérifications de `tests/e2e/parcours.mjs`, en remplaçant « autre onglet » par deux contextes de navigateur distincts (deux postes). Nouveau job CI `journeys`.
- L'e2e du front (`frontend/e2e/`) garde des réponses simulées pour les cas difficiles à provoquer (webservice injoignable, perte du WebSocket).

### D8 : Prototype et specs communes

Le prototype reste figé (Non-Goals) : il ne satisfait pas les nouvelles bornes de 40 caractères ni la mise à jour entre postes, que seules la nouvelle version implémente. C'est accepté jusqu'à son retrait ; le README le signale.

## Risks / Trade-offs

- [Temps réel tenu en mémoire d'une seule instance] → Suffisant pour une équipe sur une instance Render ; plusieurs instances demanderaient un relais (PostgreSQL `LISTEN/NOTIFY`). Noté pour le déploiement.
- [Rôle déclaratif : n'importe qui peut appeler les routes d'animation, y compris les résultats] → Accepté par la spec `connexion`. Les règles d'anonymat (seuil, sprint ouvert, aucune note par pseudo) sont appliquées par le webservice, donc un appel direct n'en apprend pas plus que l'écran de l'animateur.
- [Relecture REST après chaque notification : une requête par poste et par écriture] → Négligeable pour une équipe d'une dizaine de personnes.
- [Normalisation en minuscules différente entre Java et JavaScript sur des caractères rares] → `Locale.FRENCH` des deux côtés ; tests de normalisation sur accents et espaces.
- [Volume du change] → Implémentation par couches (contrat, domaine, persistance, REST, temps réel, front, parcours), chacune vérifiée avant la suivante ; les tâches suivent cet ordre.

## Migration Plan

Migration Flyway `V2` sur une base vide (aucune reprise des données du prototype, décision de l'utilisateur). Retour arrière : la base ne sert qu'à la nouvelle version, non encore déployée ; le prototype n'est pas touché.
