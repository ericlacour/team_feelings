# Tasks

> **Prérequis : migration vers Angular, Java et PostgreSQL terminée** (routes et tables de `saisie-ressenti-sprint`, D2 et D3 ; clôture du sprint en place). Ne pas implémenter dans le prototype `web/`.

## 1. Données (PostgreSQL)

- [ ] 1.1 Créer la table `imported_sprint` (`team_id`, `position`, `label`, `label_key`, `average`, `scale`, `imported_at`), avec une contrainte d'unicité `(team_id, label_key)`, par un script de migration du schéma (D1) — vérif : migration appliquée sur une base vide et sur une base avec des sprints existants, sans modifier `sprint` ni `feeling`

## 2. Import (webservice Java)

- [ ] 2.1 Choisir la bibliothèque de lecture Excel : celle de `planning-poker` ou de `priorisation-epic` s'il y en a une, sinon Apache POI (D2) — vérif : dépendance ajoutée, version fixée, et ajoutée à la configuration Dependabot
- [ ] 2.2 Lecture du fichier : format `.xlsx`, taille maximale 1 Mo, première feuille, colonnes repérées par l'en-tête normalisé, lignes vides ignorées, notes numériques ou texte avec virgule ou point (D2) — vérif : tests unitaires sur des fichiers d'exemple (ordre des colonnes, casse « NOTE », « 3,9 » en texte, ligne vide, fichier non Excel, colonne manquante)
- [ ] 2.3 Validation complète : libellé vide ou de plus de 30 caractères, libellé en double dans le fichier, libellé déjà utilisé par un sprint de l'application, note manquante, non numérique ou hors de 1..échelle ; toutes les erreurs collectées avec le numéro de ligne Excel, et 20 au plus listées (D2, D7) — vérif : un test par scénario du delta `historique-sprints`, messages exacts de D7
- [ ] 2.4 Route `PUT /teams/{name}/history` réservée à l'animateur : `422` avec les erreurs sans rien écrire, ou suppression puis réinsertion dans une seule transaction, avec l'échelle de l'équipe lue dans cette transaction (D1, D2) — vérif : tests d'intégration du ré-import (8 puis 10 sprints), du fichier refusé (historique inchangé) et de l'appel par un membre (refusé) ; sprints et ressentis de l'application inchangés

## 3. Historique et tendance (webservice Java)

- [ ] 3.1 Route `GET /teams/{name}/history` : sprints importés (par `position`) puis sprints clos de l'application (par `openedAt`), moyennes converties à l'échelle actuelle, `belowThreshold` sous 3 votes, sprint ouvert exclu, sans `distribution` ni `voters` (D3) — vérif : tests sur les scénarios « Importés puis sprints de l'application », « Sprint en cours », « Sprint clos sous le seuil », « Changement d'échelle après l'import » (3 sur 5 → 5,0 sur 9), et vérification de l'absence de répartition et de votants dans la réponse
- [ ] 3.2 Sprint précédent du premier sprint de l'application : le sprint importé le plus récent, considéré au-dessus du seuil (D4) — vérif : test du scénario « Premier sprint après un historique importé » (3,9 puis 4,2 sur 5 → « ▲ +0,3 »), et « Premier sprint » sans historique importé, sans tendance
- [ ] 3.3 Ouverture d'un sprint : refuser un libellé présent dans l'historique importé, avec le message de D5 — vérif : test du scénario « Libellé de l'historique importé »

## 4. Vue « Historique » (Angular)

- [ ] 4.1 Route `/equipe/historique` et lien « Historique » dans l'en-tête de l'équipe, pour les deux rôles (D6) — vérif : test e2e, lien visible pour un membre et pour l'animateur ; écran principal de l'animateur toujours sans défilement en 1366 × 600
- [ ] 4.2 Courbe SVG des 12 sprints les plus récents (points importés et sprints de l'application distingués, ligne interrompue sur « moins de 3 votes ») et tableau accessible de tous les sprints, avec un message quand l'historique est vide (D6) — vérif : tests e2e des scénarios « Membre qui consulte l'historique », « Équipe sans historique », « Plus de 12 sprints » ; aucune répartition ni votant affiché
- [ ] 4.3 Bloc d'import réservé à l'animateur : rappel de l'échelle attendue, confirmation du remplacement, message « N sprints importés. » ou liste des erreurs (D6, D7) — vérif : tests e2e de l'import valide, du ré-import confirmé et annulé, d'un fichier à plusieurs erreurs, et de l'absence du bloc pour un membre
- [ ] 4.4 Clôture d'un sprint visible dans l'historique sans autre action — vérif : test e2e, clôture de « Sprint 9 » puis ouverture de la vue « Historique » : « Sprint 9 » après le dernier sprint importé

## 5. Documentation et vérification

- [ ] 5.1 README : format du fichier Excel attendu (en-tête, ordre, notes sur l'échelle actuelle) et fichier d'exemple anonymisé dans `docs/` — vérif : le fichier d'exemple s'importe sans erreur
- [ ] 5.2 Rejouer les tests du webservice, les tests e2e Angular et `npm run spec` — vérif : tout passe

## Workflow follow-up

- Vérifier avec `/openspec-verify-change`, puis archiver avec `/openspec-archive-change`.
