# Design

## Context

Voir `proposal.md` (Why) et les deltas `historique-sprints`, `resultats-sprint` et `pilotage-sprint`.

Ce change sera implémenté **après la migration**. La cible est la stack des projets `planning-poker` et `priorisation-epic` : front Angular, webservice Java, PostgreSQL. Le design du premier change (`saisie-ressenti-sprint`, D2 et D3) a déjà fixé les routes REST et les tables `team`, `sprint` et `feeling`.

État de référence, observé dans le prototype et à reproduire dans la version migrée :
- les règles métier sont dans une seule couche (`store.js`, puis le webservice) : conversion linéaire `convertNote`, seuil `ANONYMITY_MIN = 3`, libellés comparés par `normalize` (sans casse ni espaces de bord), libellé d'au plus 30 caractères ;
- un sprint est clos s'il porte `closedAt` ou s'il n'est pas le sprint en cours (change `cloture-sprint`, D1) ; les sprints sont classés par `openedAt` ;
- la tendance compare le sprint choisi au sprint ouvert juste avant (`getSprintResults().previous`) ;
- l'écran principal de l'animateur tient sans défilement en 1366 × 600, avec très peu de marge.

Le fichier Excel de l'équipe a deux colonnes, « sprint » et « note », le sprint le plus récent en haut, sans indication d'échelle ni de nombre de votes.

## Goals / Non-Goals

**Goals:**
- Un import sûr : tout ou rien, avec des erreurs localisées par numéro de ligne, et un fichier refusé qui ne change rien.
- Un historique unique et continu pour l'équipe, sans dupliquer les règles de calcul existantes (conversion, seuil, ordre des sprints).
- Ne rien ajouter à l'écran principal, pour préserver l'exigence de non-défilement.

**Non-Goals:**
- Modifier le prototype `web/`.
- Exporter l'historique, ou modifier une ligne importée dans l'application.
- Importer des notes individuelles, ou un fichier CSV.

## Decisions

### D1 : Table dédiée `imported_sprint`, séparée de `sprint`

```
imported_sprint(team_id, position, label, label_key, average, scale, imported_at)
  -- position : 1 = le plus ancien ; label_key = libellé normalisé, unique par équipe
```

Les sprints importés n'ont ni votes, ni commentaire, ni état ouvert ou clos : les ranger dans `sprint` obligerait à leur donner un faux statut, et à prévoir des cas particuliers dans tous les calculs (votes, seuil, clôture). Avec une table séparée, le ré-import est trivial : supprimer les lignes de l'équipe, puis insérer les nouvelles, dans une seule transaction. Les tables `sprint` et `feeling` ne sont jamais touchées.

- *Alternative écartée* : une colonne `imported` dans `sprint`. On réutilise l'ordre et l'affichage existants, mais chaque requête sur les sprints doit alors exclure ou inclure les sprints importés, ce qui multiplie les risques d'erreur.

### D2 : Lecture du fichier côté Java, validation complète avant écriture

Le front envoie le fichier tel quel (`multipart/form-data`). Le webservice :
1. vérifie le format `.xlsx`, avec une taille maximale de 1 Mo, et lit la première feuille avec la bibliothèque Excel déjà utilisée par `planning-poker` ou `priorisation-epic`, à défaut Apache POI ;
2. repère les colonnes par l'en-tête normalisé (« sprint », « note ») ;
3. valide **toutes** les lignes et collecte toutes les erreurs : `{ line, reason }`, où `line` est le numéro de ligne Excel, en-tête compris ;
4. en cas d'erreur, répond `422` avec la liste et n'écrit rien ; sinon, efface puis réinsère l'historique dans une seule transaction.

Une note peut être lue de deux façons : cellule numérique, ou texte avec une virgule ou un point décimal (« 3,9 », « 3.9 »). L'échelle enregistrée est `team.scale` lue dans la même transaction, pour éviter un import sur une échelle modifiée entre-temps.

| Route | Rôle | Réponse |
|---|---|---|
| `PUT /teams/{name}/history` | animateur ; corps : le fichier | `200 { imported: n }` ou `422 { errors: [{ line, reason }] }` |
| `GET /teams/{name}/history` | toute personne de l'équipe | `[{ label, source, average, belowThreshold }]`, du plus ancien au plus récent |

`PUT` plutôt que `POST` : l'appel remplace la ressource « historique importé » entière, et le rejouer donne le même résultat.

### D3 : Historique calculé à la lecture, sans copie des sprints clos

`GET /history` concatène deux listes :
- les sprints importés, triés par `position` (`source: "import"`), avec leur moyenne convertie à l'échelle actuelle par la même fonction `convertNote` ;
- les sprints **clos** de l'application, triés par `openedAt` (`source: "app"`) : `average` vient du calcul de résultats existant, et vaut `null` avec `belowThreshold: true` sous 3 votes.

Rien n'est copié à la clôture : un sprint clos « apparaît » dans l'historique parce que la lecture l'inclut. La règle de clôture et l'historique ne peuvent donc pas se désynchroniser, et un changement d'échelle s'applique aux deux sources de la même façon.

La réponse ne contient jamais `distribution` ni `voters` : un membre peut appeler cette route sans rien obtenir de plus que la moyenne (spec `resultats-sprint`, exception « Historique »).

### D4 : Tendance avec un sprint importé

Le calcul du sprint précédent (`previous` des résultats) devient : le sprint de l'application ouvert juste avant, **sinon** le sprint importé de `position` maximale. La moyenne d'un sprint importé est toujours considérée comme au-dessus du seuil : le fichier ne donne pas le nombre de votes. La réponse garde la forme `{ label, average }`, sans changement côté front.

### D5 : Unicité des libellés dans les deux sens

- À l'import, un libellé dont la clé normalisée existe dans `sprint` rend la ligne invalide.
- À l'ouverture d'un sprint (`PUT /teams/{name}/sprints/{label}`), une clé présente dans `imported_sprint` est refusée : « Le sprint « Sprint 8 » figure déjà dans l'historique importé : choisissez un autre libellé. ». Le contrôle s'ajoute à celui des sprints clos (change `cloture-sprint`, D2).

### D6 : Vue « Historique » séparée de l'écran principal

Une route Angular `/equipe/historique` affiche la vue, avec un lien « Historique » dans l'en-tête de l'équipe, à côté de « Se déconnecter », pour les deux rôles. L'écran principal ne gagne qu'un lien dans l'en-tête, déjà présent sur une ligne : l'exigence de non-défilement en 1366 × 600 est préservée.

Contenu de la vue :
- **courbe** en SVG, construite comme la jauge des résultats, sans bibliothèque de graphiques : axe vertical de 1 à X, un point par sprint pour les 12 plus récents, ligne interrompue sur un sprint « moins de 3 votes », points importés et points de l'application distingués par leur forme, couleur par la rampe d'humeur existante ;
- **tableau** (sprint, moyenne, origine) avec tous les sprints, lu par les lecteurs d'écran ; la courbe est `aria-hidden` ;
- pour l'animateur seulement, un bloc « Importer un fichier Excel » : choix du fichier, confirmation si un historique existe (« Les 8 sprints importés seront remplacés. »), puis message de succès (« 10 sprints importés. ») ou liste des erreurs par ligne.

### D7 : Messages d'erreur

Chaque erreur reprend le numéro de ligne Excel, pour que l'animateur corrige directement dans son fichier :
- « Ligne 4 : la note doit être comprise entre 1 et 5. »
- « Ligne 2 : la note est manquante. » ; « Ligne 6 : la note « bien » n'est pas un nombre. »
- « Ligne 3 : le libellé dépasse 30 caractères. » ; « Ligne 7 : le libellé est vide. »
- « Ligne 5 : le libellé « Sprint 3 » apparaît déjà ligne 3. »
- « Ligne 2 : « Sprint 12 » existe déjà dans l'application. »

Au-delà de 20 erreurs, le message affiche les 20 premières et « … et N autres erreurs ».

## Risks / Trade-offs

- [Notes réputées sur l'échelle actuelle : un fichier rempli sur une autre échelle est mal interprété] → Choix de l'utilisateur. La note hors de l'échelle est refusée, ce qui détecte le cas d'un fichier sur 10 importé dans une équipe sur 5, mais pas l'inverse. Le formulaire d'import rappelle l'échelle attendue : « Notes attendues de 1 à 5. ».
- [Sprints importés sans nombre de votes : le seuil d'anonymat ne peut pas s'appliquer] → Accepté. Ces moyennes étaient déjà partagées dans le fichier de l'équipe.
- [Les membres voient la moyenne des sprints clos : nouvelle exposition] → Moyenne seulement, et seulement à partir de 3 votes. La répartition et les votants restent réservés à l'animateur (D3).
- [Un ré-import par erreur efface l'historique précédent] → Confirmation obligatoire. Pas de restauration ; l'animateur garde son fichier Excel.
- [Le rôle animateur est déclaratif : un membre peut se déclarer animateur et importer] → Même limite que la clôture du sprint ; à traiter avec l'authentification du webservice.

## Migration Plan

Aucune donnée existante à reprendre : la table `imported_sprint` est créée vide par un script de migration du schéma, au format de l'outil de migration des projets de référence. Retour arrière : supprimer la table, la route `/history` et la vue. Les sprints de l'application ne sont pas affectés.
