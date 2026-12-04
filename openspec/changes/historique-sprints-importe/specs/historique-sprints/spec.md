# Spec Delta

## Purpose

Donner à toute l'équipe la mémoire de son ressenti sur la durée : reprendre, depuis un fichier Excel, la moyenne des sprints passés avant l'application, et afficher l'historique des moyennes, sprints importés puis sprints clos dans l'application.

## ADDED Requirements

### Requirement: Import de l'historique réservé à l'animateur
Le système SHALL permettre à l'animateur d'importer un fichier Excel (`.xlsx`) contenant la moyenne des sprints passés de son équipe. Le système MUST NOT proposer l'import à un membre.

#### Scenario: Import par l'animateur
- **GIVEN** l'animateur de l'équipe « Licorne » est connecté
- **WHEN** il choisit un fichier Excel valide de 8 sprints et l'importe
- **THEN** l'historique importé de « Licorne » contient ces 8 sprints
- **AND** un message indique « 8 sprints importés. »

#### Scenario: Membre connecté
- **WHEN** un membre est connecté
- **THEN** aucune commande d'import ne lui est proposée

#### Scenario: Fichier qui n'est pas un fichier Excel
- **WHEN** l'animateur importe un fichier qui n'est pas au format `.xlsx`
- **THEN** l'import est refusé
- **AND** un message indique que le fichier doit être un fichier Excel (`.xlsx`)

### Requirement: Structure du fichier d'historique
Le système SHALL lire la première feuille du fichier : une ligne d'en-tête avec les colonnes « sprint » et « note », reconnues par leur nom sans tenir compte de la casse ni des espaces, puis une ligne par sprint, le plus récent en haut. Les lignes entièrement vides sont ignorées.

#### Scenario: Sprints dans l'ordre du fichier
- **GIVEN** le fichier contient, sous l'en-tête, « Sprint 8 ; 3,9 », « Sprint 7 ; 3,2 » puis « Sprint 6 ; 4 »
- **WHEN** l'animateur l'importe
- **THEN** l'historique va de « Sprint 6 » (le plus ancien) à « Sprint 8 » (le plus récent)

#### Scenario: Colonnes dans un autre ordre ou avec une autre casse
- **GIVEN** l'en-tête du fichier est « NOTE » puis « Sprint »
- **WHEN** l'animateur l'importe
- **THEN** l'import est accepté, chaque colonne étant reconnue par son nom

#### Scenario: Colonne manquante
- **GIVEN** l'en-tête du fichier ne contient pas de colonne « note »
- **WHEN** l'animateur l'importe
- **THEN** l'import est refusé
- **AND** un message indique que le fichier doit contenir les colonnes « sprint » et « note »

#### Scenario: Lignes vides
- **GIVEN** le fichier contient une ligne entièrement vide entre deux sprints
- **WHEN** l'animateur l'importe
- **THEN** la ligne vide est ignorée et les deux sprints sont importés

### Requirement: Notes de l'historique
La note d'une ligne est la moyenne du sprint : un nombre entier ou décimal compris entre 1 et l'échelle actuelle de l'équipe. Le système SHALL l'enregistrer avec cette échelle, pour la convertir si l'échelle change ensuite.

#### Scenario: Notes lues sur l'échelle actuelle
- **GIVEN** l'échelle de l'équipe vaut 5
- **WHEN** l'animateur importe un fichier dont un sprint a la note 3,9
- **THEN** ce sprint est enregistré avec la moyenne « 3,9 sur 5 »

#### Scenario: Changement d'échelle après l'import
- **GIVEN** un sprint importé a la moyenne 3 sur 5
- **WHEN** l'animateur passe l'échelle à 9
- **THEN** l'historique affiche ce sprint à « 5,0 sur 9 », par la même conversion linéaire que les ressentis

### Requirement: Libellés de l'historique
Le libellé d'une ligne MUST être non vide, d'au plus 30 caractères (espaces de début et de fin exclus), unique dans le fichier et différent des libellés des sprints de l'application. Les libellés sont comparés sans tenir compte de la casse ni des espaces de début et de fin.

#### Scenario: Libellé trop long
- **WHEN** l'animateur importe un fichier dont la ligne 3 a un libellé de 31 caractères
- **THEN** l'import est refusé
- **AND** le message indique que le libellé de la ligne 3 dépasse 30 caractères

### Requirement: Import tout ou rien
Le système MUST refuser le fichier entier si une seule ligne est invalide (libellé ou note), et SHALL lister chaque ligne en cause avec son numéro dans le fichier et la raison du refus. Un fichier refusé ne modifie pas l'historique existant.

#### Scenario: Note hors de l'échelle
- **GIVEN** l'échelle de l'équipe vaut 5
- **WHEN** l'animateur importe un fichier dont la ligne 4 a la note 7
- **THEN** l'import est refusé
- **AND** le message indique « Ligne 4 : la note doit être comprise entre 1 et 5. »
- **AND** l'historique importé est inchangé

#### Scenario: Plusieurs lignes invalides
- **WHEN** l'animateur importe un fichier dont la ligne 2 n'a pas de note et la ligne 5 répète le libellé de la ligne 3
- **THEN** l'import est refusé
- **AND** le message liste la ligne 2 (note manquante) et la ligne 5 (libellé en double)

#### Scenario: Libellé déjà utilisé dans l'application
- **GIVEN** l'équipe a ouvert le sprint « Sprint 12 » dans l'application
- **WHEN** l'animateur importe un fichier dont la ligne 2 a le libellé « sprint 12 »
- **THEN** l'import est refusé
- **AND** le message indique que « Sprint 12 » existe déjà dans l'application

#### Scenario: Fichier sans sprint
- **WHEN** l'animateur importe un fichier qui ne contient que la ligne d'en-tête
- **THEN** l'import est refusé
- **AND** un message indique que le fichier ne contient aucun sprint

### Requirement: Remplacement de l'historique importé
Un nouvel import valide SHALL effacer tout l'historique importé de l'équipe, puis le recréer à partir du fichier. Le système MUST NOT modifier les sprints, ressentis et commentaires saisis dans l'application. L'animateur SHALL confirmer le remplacement quand un historique importé existe déjà.

#### Scenario: Ré-import
- **GIVEN** l'historique importé contient 8 sprints
- **WHEN** l'animateur confirme l'import d'un fichier de 10 sprints
- **THEN** l'historique importé contient exactement les 10 sprints du nouveau fichier
- **AND** les sprints de l'application et leurs ressentis sont inchangés

#### Scenario: Confirmation du remplacement
- **GIVEN** l'historique importé contient 8 sprints
- **WHEN** l'animateur choisit un nouveau fichier
- **THEN** une confirmation indique que les 8 sprints importés seront remplacés
- **AND** s'il annule, l'historique importé est inchangé

### Requirement: Historique visible par toute l'équipe
Le système SHALL proposer à toute personne connectée, membre ou animateur, une vue « Historique » montrant la moyenne de chaque sprint de l'équipe, sur l'échelle actuelle, arrondie à une décimale avec une virgule, en courbe et en tableau lisible par un lecteur d'écran. Elle MUST NOT afficher la répartition des notes ni les votants.

#### Scenario: Membre qui consulte l'historique
- **GIVEN** l'équipe a importé 8 sprints et clos 2 sprints dans l'application, chacun avec au moins 3 votes
- **WHEN** un membre ouvre la vue « Historique »
- **THEN** il voit les 10 sprints avec leur moyenne, les 8 sprints importés puis les 2 sprints clos
- **AND** aucune répartition ni aucun votant ne lui est affiché

#### Scenario: Équipe sans historique
- **GIVEN** l'équipe n'a rien importé et n'a clos aucun sprint
- **WHEN** une personne ouvre la vue « Historique »
- **THEN** un message indique qu'aucun sprint n'est encore dans l'historique

### Requirement: Ordre de l'historique
Le système SHALL présenter les sprints du plus ancien au plus récent : d'abord les sprints importés, dans l'ordre du fichier, puis les sprints clos dans l'application, dans leur ordre d'ouverture. La courbe MUST montrer au plus les 12 sprints les plus récents ; le tableau les liste tous.

#### Scenario: Importés puis sprints de l'application
- **GIVEN** l'historique importé va de « Sprint 1 » à « Sprint 8 » et l'équipe a clos « Sprint 9 » puis « Sprint 10 » dans l'application
- **WHEN** une personne ouvre la vue « Historique »
- **THEN** les sprints apparaissent dans l'ordre « Sprint 1 » à « Sprint 10 »

#### Scenario: Plus de 12 sprints
- **GIVEN** l'historique compte 20 sprints
- **WHEN** une personne ouvre la vue « Historique »
- **THEN** la courbe montre les 12 sprints les plus récents
- **AND** le tableau liste les 20 sprints

### Requirement: Sprints de l'application dans l'historique
Un sprint de l'application SHALL apparaître dans l'historique dès sa clôture, à la suite des sprints déjà présents, sans action supplémentaire. Un sprint ouvert MUST NOT y apparaître. Un sprint clos avec moins de 3 votes SHALL y figurer sans moyenne, avec la mention « moins de 3 votes ».

#### Scenario: Clôture d'un sprint
- **GIVEN** l'historique se termine par le sprint importé « Sprint 8 »
- **WHEN** l'animateur clôt « Sprint 9 », qui a reçu 4 votes
- **THEN** « Sprint 9 » apparaît dans l'historique après « Sprint 8 », avec sa moyenne

#### Scenario: Sprint en cours
- **GIVEN** le sprint « Sprint 10 » est ouvert
- **WHEN** une personne ouvre la vue « Historique »
- **THEN** « Sprint 10 » n'apparaît pas dans l'historique

#### Scenario: Sprint clos sous le seuil
- **GIVEN** le sprint « Sprint 9 » est clos avec 2 votes
- **WHEN** une personne ouvre la vue « Historique »
- **THEN** « Sprint 9 » figure dans l'historique avec la mention « moins de 3 votes » et sans moyenne
- **AND** la courbe s'interrompt à ce sprint
