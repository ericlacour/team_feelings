# Tasks

## 1. Contrat d'échange (`contract/`)

- [x] 1.1 Routes REST de D1 dans `openapi.yaml` (`joinTeam`, `getTeamState`, `setScale`, `openSprint`, `closeSprint`, `setComment`, `saveFeeling`, `listSprints`, `getSprintResults`), réponses d'erreur `400`, `404`, `409` en `problem+json` ; schémas JSON (équipe, état, sprint, liste, résultats, requêtes) et un exemple par cas, dont un résultat masqué (sous le seuil) et un sprint ouvert ; `ALLOWED_OPERATIONS` mis à jour (D1, D3, D5) — vérif : `npm run validate && npm test` passent ; le schéma des résultats refuse une propriété qui associerait un pseudo à une note
- [x] 1.2 `asyncapi.yaml` : canal `/ws/teams/{teamId}`, messages `teamChanged` et `tick`, fermeture `4404` ; `MESSAGE_ACTIONS` mis à jour (D4) — vérif : `npm run validate && npm test` passent ; un message non prévu est refusé

## 2. Domaine (`backend/.../domain`)

- [x] 2.1 Normalisation, `Team`, `Sprint`, `Feeling` et leurs règles : échelle 3..10, libellé 1..30, commentaire ≤ 200, pseudo et équipe 1..40 après `trim`, note 1..échelle, ouverture (clôture du sprint précédent, libellé clos refusé, libellé du sprint en cours sans effet), clôture définitive, vote refusé sur un sprint clos ; messages exacts de `store.js` (D2, D3) — vérif : un test JUnit par scénario de règle des specs `connexion`, `pilotage-sprint` et `ressenti-sprint` ; normalisation testée sur accents, casse et espaces
- [x] 2.2 `ScaleConversion` et `SprintResults` : moyenne exacte, répartition arrondie, votants triés, notes converties, seuil de 3 votes, masquage du sprint ouvert, sprint précédent (D3) — vérif : tests des scénarios chiffrés de `resultats-sprint` (4,0 ; 3,7 ; 7,0 sur 10 ; 7,75 → 8 ; seuil à 1, 2 et 3 votes ; sprint ouvert) ; propriétés jqwik (1 et maximum conservés, aucun agrégat sous 3 votes ni pour un sprint ouvert) ; JaCoCo ≥ 90 % des lignes du domaine

## 3. Persistance et cas d'usage

- [x] 3.1 Migration `V2__equipes_sprints_ressentis.sql` (D2) et dépôts JDBC — vérif : `FlywayMigrationTest` étendu (tables, contraintes d'unicité et `CHECK`) ; tests des dépôts sur PostgreSQL (écriture et relecture, unicité insensible à la casse)
- [x] 3.2 Cas d'usage de D1 avec verrou de la ligne `team` à chaque écriture et `revision` incrémentée (D3) — vérif : tests d'intégration ; test de concurrence (clôture et vote lancés en parallèle de nombreuses fois : aucun vote enregistré après `closed_at`) ; un échec de validation ne modifie rien

## 4. Routes REST et erreurs

- [x] 4.1 Contrôleurs REST de D1 et `RestErrorHandler` (`problem+json`, catalogue `messages.properties`) (D1, D5) — vérif : tests HTTP par route (succès, `400`, `404`, `409`, corps illisible, champ hors contrat) ; chaque réponse validée contre son schéma du contrat ; les exemples `problem` du contrat égaux aux messages renvoyés
- [x] 4.2 Anonymat dans les réponses — vérif : tests sur les scénarios « Seuil d'anonymat des résultats », « Résultats affichés à la clôture du sprint » et « Liste des votants sans leurs notes » : aucune réponse (état, liste, résultats) ne contient la note d'un autre pseudo ; `average`, `distribution` et `previous.average` à `null` sous le seuil ou pour un sprint ouvert ; `GET …/state` ne renvoie que la note du pseudo demandé

## 5. Temps réel (WebSocket)

- [x] 5.1 `TeamSocketHandler` et diffuseur : canal `/ws/teams/{teamId}`, `teamChanged` après commit, révision initiale à l'ouverture, `tick` toutes les 5 s, `4404` pour une équipe inconnue, origines de `ALLOWED_ORIGINS`, 16 Ko maximum (D4) — vérif : tests avec un vrai client WebSocket : notification reçue par les connexions de l'équipe et pas par celles d'une autre équipe (« Écrans d'une autre équipe ») ; aucune notification pour une écriture refusée ; origine inconnue refusée ; messages valides contre `asyncapi.yaml`
- [x] 5.2 `ArchitectureTest` toujours vert avec les nouveaux paquets ; `ContractExamplesTest` couvre les nouveaux schémas — vérif : `./mvnw -B verify` passe

## 6. Front (`frontend/`)

- [ ] 6.1 Services `TeamApi`, `TeamSocket` (vivacité, reconnexion 0/1/2/4/8/10 s, relecture à la reconnexion), `SessionStore` (D1, D4, D6) — vérif : tests Vitest (appels et erreurs `problem+json`, horloge simulée pour la reconnexion, `4404` sans reconnexion, session relue au démarrage)
- [ ] 6.2 Écran de connexion et route `/equipe` gardée : pseudo, équipe, « Je suis l'animateur », messages d'erreur, `maxlength` 40, déconnexion (D6) — vérif : tests de composant des scénarios de `connexion` (dont « Pseudo ou équipe trop long » et « Rechargement de la page »)
- [ ] 6.3 Mon ressenti : sprint en cours, commentaire en lecture seule, notes 1..X, validation, note actuelle, sprint clos en lecture seule, aucun sprint (D6) — vérif : tests de composant des scénarios de `ressenti-sprint` (hors mise en page et temps réel, couverts en 7)
- [ ] 6.4 Pilotage : échelle, ouverture du sprint et message de clôture au passage, commentaire avec compteur, « Clore le sprint » avec confirmation (texte sous le seuil), indisponibilités (D6) — vérif : tests de composant des scénarios de `pilotage-sprint`
- [ ] 6.5 Résultats : liste des sprints « (en cours) » / « (clos) », jauge SVG, humeur, tendance, jetons « +n », votants, mention de conversion, messages sous le seuil et sprint ouvert ; bloc absent pour un membre (D3, D6) — vérif : tests de composant des scénarios de `resultats-sprint` (humeur, tendance « ▲ +1,2 », « ▲ +1,7 », « = stable », jetons de la note 6, textes accessibles)
- [ ] 6.6 Styles de `web/style.css` repris dans `src/styles/`, page provisoire du socle retirée (D6) — vérif : test de la charte toujours vert ; captures 1366 × 600 et 390 × 844 de l'écran animateur le plus chargé comparées à celles du prototype (`docs/captures/`)

## 7. Parcours de bout en bout

- [ ] 7.1 `frontend/e2e-journeys/` et `playwright.journeys.config.ts` : démarrage du jar et du front construit sur une base PostgreSQL ; reprise des vérifications de `tests/e2e/parcours.mjs` (D7) — vérif : parcours verts sur Chromium, Firefox et WebKit, dont « aucun défilement » à 1366 × 600 (animateur le plus chargé, messages affichés) et 390 × 844 (membre et animateur)
- [ ] 7.2 Parcours à deux postes (deux contextes de navigateur) : ouverture, commentaire, échelle, vote, clôture vus sans rechargement en moins de 2 s ; vote envoyé après la clôture refusé ; coupure puis reprise du WebSocket avec l'état courant (spec `partage-equipe`) — vérif : un test par scénario de `partage-equipe` et par scénario « autre poste » des deltas `ressenti-sprint` et `resultats-sprint`
- [ ] 7.3 Job CI `journeys` (PostgreSQL 17, jar, front construit, trois navigateurs) ajouté à `ci.yml` — vérif : job vert sur la PR ; contrôle `journeys` ajouté à la liste du README pour la protection de `main`

## 8. Documentation et vérification

- [ ] 8.1 README : utilisation de la nouvelle version en local (connexion, deux postes), écarts du prototype figé (D8), parcours de bout en bout — vérif : commandes exécutées telles quelles dans la session
- [ ] 8.2 Rejouer toutes les vérifications : prototype (`npm test`, `npm run test:e2e`, `npm run spec`), contrat, webservice, front, parcours — vérif : tout passe en local, CI verte sur la PR

## Workflow follow-up

- Vérifier avec `/openspec-verify-change`, puis archiver avec `/openspec-archive-change`.
- Changes suivants : déploiement (Render, Neon), puis `historique-sprints-importe` (à adapter aux identifiants opaques de D1 : `PUT /api/teams/{teamId}/history`), puis retrait du prototype.
