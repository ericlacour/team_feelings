# partage-equipe Specification

## Purpose

Partager les données d'une équipe entre tous les postes de ses membres et tenir l'écran équipe de chaque poste à jour en temps réel, sans rechargement de la page.

## Requirements

### Requirement: Données partagées entre les postes
Le système SHALL conserver l'échelle, les sprints, les commentaires et les ressentis d'une équipe sur le serveur, de sorte que toute personne qui rejoint l'équipe, depuis n'importe quel poste ou navigateur, voie le même état. Le ressenti d'une personne MUST rester visible d'elle seule, et seulement sous forme d'agrégats pour l'animateur.

#### Scenario: Vote depuis un autre poste
- **GIVEN** le sprint en cours « Sprint 12 » est ouvert
- **WHEN** Alice note le sprint depuis son poste et que l'animateur se connecte à la même équipe depuis un autre poste
- **THEN** l'animateur voit 1 vote et « Alice » parmi les votants

#### Scenario: Reconnexion depuis un autre navigateur
- **GIVEN** Alice a noté le « Sprint 12 » à 4 sur 5 depuis un navigateur
- **WHEN** elle se connecte avec le même pseudo et la même équipe depuis un autre navigateur
- **THEN** la note 4 apparaît comme sa note actuelle

#### Scenario: Note d'un autre membre
- **GIVEN** Bob a noté le « Sprint 12 » depuis son poste
- **WHEN** Alice affiche la vue équipe depuis le sien
- **THEN** la note de Bob ne lui est ni affichée ni transmise

### Requirement: Écran équipe mis à jour en temps réel
Le système SHALL mettre à jour l'écran équipe de chaque poste connecté à l'équipe, sans rechargement de la page, dans les 2 secondes qui suivent une modification faite depuis un autre poste : ouverture ou clôture d'un sprint, commentaire, échelle, et, pour l'animateur, nombre de votes et votants.

#### Scenario: Ouverture d'un sprint vue par un membre
- **GIVEN** Alice, membre, affiche la vue équipe sans sprint ouvert
- **WHEN** l'animateur ouvre « Sprint 12 » depuis son poste
- **THEN** l'écran d'Alice affiche « Sprint 12 » et la saisie de la note, sans rechargement

#### Scenario: Commentaire vu par un membre
- **GIVEN** Alice, membre, affiche le « Sprint 12 »
- **WHEN** l'animateur enregistre le commentaire « Bonne livraison » depuis son poste
- **THEN** l'écran d'Alice affiche « Bonne livraison », sans rechargement

#### Scenario: Échelle modifiée pendant la saisie
- **GIVEN** Alice, membre, affiche la saisie de la note avec une échelle de 5
- **WHEN** l'animateur passe l'échelle à 10 depuis son poste
- **THEN** l'écran d'Alice propose les notes 1 à 10, sans rechargement

#### Scenario: Vote vu par l'animateur
- **GIVEN** l'animateur affiche les résultats du sprint en cours, ouvert, avec 2 votes
- **WHEN** Bob enregistre son ressenti depuis son poste
- **THEN** l'écran de l'animateur indique 3 votes et ajoute « Bob » aux votants, sans rechargement

#### Scenario: Écrans d'une autre équipe
- **GIVEN** Alice affiche la vue de l'équipe « Licorne »
- **WHEN** l'animateur de l'équipe « Dragon » ouvre un sprint
- **THEN** l'écran d'Alice est inchangé

### Requirement: Reprise après une perte de connexion
Le système SHALL rétablir automatiquement la mise à jour en temps réel après une perte de connexion avec le serveur, et afficher alors l'état courant de l'équipe, modifications faites pendant la coupure comprises. Pendant la coupure, l'écran MUST l'indiquer.

#### Scenario: Coupure pendant une clôture
- **GIVEN** Alice affiche la saisie du « Sprint 12 » et sa connexion au serveur est coupée
- **WHEN** l'animateur clôt le « Sprint 12 » pendant la coupure, puis la connexion d'Alice revient
- **THEN** l'écran d'Alice indique que le « Sprint 12 » est clos, sans rechargement

#### Scenario: Connexion perdue
- **GIVEN** Alice affiche la vue équipe
- **WHEN** la connexion au serveur est perdue
- **THEN** un message indique que la connexion est perdue et qu'une reconnexion est en cours
- **AND** le message disparaît une fois la connexion rétablie
