# ressenti-sprint Specification

## Purpose

Permettre à chaque personne de l'équipe, membre ou animateur, d'exprimer son ressenti sur le sprint en cours par une note sur l'échelle de l'équipe, et de la corriger tant qu'il le souhaite.

## Requirements

### Requirement: Saisie d'une note de ressenti
Le système SHALL permettre à un membre de noter le sprint en cours par un entier de 1 à X, X étant l'échelle de son équipe. Seules les notes de 1 à X MUST être proposées.

#### Scenario: Saisie réussie
- **GIVEN** l'échelle de l'équipe vaut 5 et le sprint en cours est « Sprint 12 »
- **WHEN** Alice, membre, choisit la note 4 et valide
- **THEN** le ressenti « 4 sur 5 » d'Alice est enregistré pour le « Sprint 12 »
- **AND** une confirmation s'affiche

#### Scenario: Notes proposées selon l'échelle
- **GIVEN** l'échelle de l'équipe vaut 7
- **WHEN** un membre affiche la saisie du ressenti
- **THEN** exactement les notes 1 à 7 lui sont proposées

#### Scenario: Validation sans note
- **WHEN** un membre valide sans avoir choisi de note
- **THEN** l'enregistrement est refusé
- **AND** un message lui demande de choisir une note

### Requirement: Un seul ressenti par membre et par sprint
Le système SHALL conserver au plus un ressenti par pseudo et par sprint. Une nouvelle saisie MUST remplacer la précédente. Les pseudos MUST être comparés sans tenir compte de la casse ni des espaces en début et fin.

#### Scenario: Nouvelle saisie du même membre
- **GIVEN** Alice a déjà noté le « Sprint 12 » à 2
- **WHEN** elle saisit la note 4 pour le même sprint
- **THEN** son ressenti pour le « Sprint 12 » vaut 4
- **AND** il n'existe qu'un seul ressenti d'Alice pour ce sprint

#### Scenario: Même pseudo avec une casse différente
- **GIVEN** « Alice » a noté le « Sprint 12 »
- **WHEN** « alice » saisit une note pour le « Sprint 12 »
- **THEN** la note remplace celle d'« Alice »

### Requirement: Affichage de son propre ressenti
Le système SHALL afficher au membre connecté la note qu'il a déjà donnée pour le sprint en cours, le cas échéant. Le membre MUST NOT voir les notes des autres membres.

#### Scenario: Retour d'un membre ayant déjà noté
- **GIVEN** Alice a noté le « Sprint 12 » à 4
- **WHEN** elle se reconnecte
- **THEN** la note 4 apparaît comme sa note actuelle

#### Scenario: Notes des autres membres
- **GIVEN** Bob a noté le « Sprint 12 »
- **WHEN** Alice affiche la saisie du ressenti
- **THEN** la note de Bob ne lui est pas visible

### Requirement: Saisie impossible sans sprint en cours
Le système MUST NOT permettre de saisir un ressenti tant que l'animateur n'a ouvert aucun sprint pour l'équipe.

#### Scenario: Équipe sans sprint
- **GIVEN** l'équipe n'a encore aucun sprint
- **WHEN** un membre se connecte
- **THEN** un message indique qu'aucun sprint n'est ouvert et qu'il faut attendre l'animateur
- **AND** aucune note ne peut être saisie

### Requirement: Saisie ouverte à l'animateur
Le système SHALL permettre à une personne connectée en tant qu'animateur de saisir son propre ressenti, avec les mêmes règles qu'un membre.

#### Scenario: Animateur qui note le sprint
- **GIVEN** l'animateur « Carole » est connecté et le sprint en cours est « Sprint 12 »
- **WHEN** il choisit la note 3 et valide
- **THEN** le ressenti « 3 sur 5 » de « Carole » est enregistré pour le « Sprint 12 »

### Requirement: Sprint en cours visible sans défilement
Le système SHALL afficher le sprint en cours (libellé, commentaire de l'animateur, sélecteur de note et bouton de validation) sans défilement, pour un membre comme pour l'animateur, sur un écran d'ordinateur portable (zone d'affichage de 1366 × 600 pixels) et sur un téléphone (390 × 844 pixels). Sur ordinateur, l'écran de l'animateur MUST tenir entièrement sans défilement, bloc Pilotage compris, y compris quand des messages de confirmation sont affichés.

#### Scenario: Animateur sur ordinateur portable
- **GIVEN** l'animateur est connecté, un sprint est ouvert avec un commentaire de 200 caractères et l'échelle vaut 10
- **WHEN** la vue équipe s'affiche dans une zone de 1366 × 600 pixels
- **THEN** le libellé du sprint, le commentaire, toutes les notes et le bouton « Valider mon ressenti » sont visibles sans défilement
- **AND** le bloc Pilotage est entièrement visible, jusqu'au bouton d'enregistrement du commentaire

#### Scenario: Animateur sur ordinateur portable avec messages affichés
- **GIVEN** l'animateur vient d'enregistrer l'échelle, d'ouvrir un sprint, d'enregistrer le commentaire et de valider son ressenti, et les messages de confirmation du Pilotage et du ressenti sont affichés
- **WHEN** la vue équipe s'affiche dans une zone de 1366 × 600 pixels
- **THEN** la page ne présente aucun défilement vertical

#### Scenario: Membre sur téléphone
- **GIVEN** un membre est connecté, un sprint est ouvert avec un commentaire de 200 caractères et l'échelle vaut 10
- **WHEN** la vue équipe s'affiche dans une zone de 390 × 844 pixels
- **THEN** le libellé du sprint, le commentaire, toutes les notes et le bouton « Valider mon ressenti » sont visibles sans défilement

#### Scenario: Animateur sur téléphone
- **GIVEN** l'animateur est connecté et un sprint est ouvert
- **WHEN** la vue équipe s'affiche dans une zone de 390 × 844 pixels
- **THEN** le sprint en cours et la saisie du ressenti apparaissent avant le bloc Pilotage

### Requirement: Saisie impossible sur un sprint clos
Le système MUST NOT enregistrer de ressenti pour un sprint clos, y compris une saisie envoyée depuis un écran affiché avant la clôture, sur le même poste ou sur un autre. Lorsque le sprint en cours est clos, le système SHALL indiquer qu'il est clos, afficher à la personne connectée sa propre note en lecture seule si elle a voté, et MUST NOT proposer de sélecteur de note.

#### Scenario: Membre sur un sprint clos
- **GIVEN** Alice a noté le « Sprint 12 » à 4 sur 5 et l'animateur a clos le « Sprint 12 »
- **WHEN** Alice affiche la vue équipe
- **THEN** elle voit « Sprint 12 » indiqué comme clos, avec le message « Ce sprint est clos : les votes sont figés. »
- **AND** elle voit « Votre note : 4 sur 5. »
- **AND** aucune note ne peut être saisie

#### Scenario: Membre n'ayant pas voté
- **GIVEN** Bob n'a pas noté le « Sprint 12 », qui est clos
- **WHEN** Bob affiche la vue équipe
- **THEN** il voit que le sprint est clos et qu'il doit attendre l'ouverture du prochain sprint
- **AND** aucune note ne peut être saisie

#### Scenario: Vote envoyé après la clôture
- **GIVEN** Alice affiche la saisie du « Sprint 12 » dans un onglet
- **AND** l'animateur clôt le « Sprint 12 » depuis un autre onglet
- **WHEN** Alice valide une note avant que son écran ne soit mis à jour
- **THEN** l'enregistrement est refusé avec un message indiquant que le sprint est clos
- **AND** les ressentis du « Sprint 12 » sont inchangés

#### Scenario: Clôture vue depuis un autre onglet
- **GIVEN** Alice affiche la saisie du « Sprint 12 » dans un onglet
- **WHEN** l'animateur clôt le « Sprint 12 » depuis un autre onglet du même navigateur
- **THEN** l'écran d'Alice indique que le sprint est clos, sans rechargement de la page

#### Scenario: Clôture vue depuis un autre poste
- **GIVEN** Alice affiche la saisie du « Sprint 12 » sur son poste
- **WHEN** l'animateur clôt le « Sprint 12 » depuis son propre poste
- **THEN** l'écran d'Alice indique que le sprint est clos et ne propose plus de note, sans rechargement de la page
