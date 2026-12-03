# Spec Delta

## Purpose

Permettre à l'animateur d'exploiter les ressentis recueillis : pour le sprint en cours ou un sprint précédent, voir le nombre de votes, la moyenne, la répartition des notes et qui a voté, sans lever l'anonymat des notes.

## ADDED Requirements

### Requirement: Résultats réservés à l'animateur
Le système SHALL afficher un bloc « Résultats » à une personne connectée en tant qu'animateur. Le système MUST NOT afficher ce bloc ni aucun résultat agrégé à un membre.

#### Scenario: Animateur connecté
- **GIVEN** l'équipe a un sprint ouvert
- **WHEN** l'animateur est connecté
- **THEN** le bloc « Résultats » est affiché

#### Scenario: Membre connecté
- **WHEN** un membre est connecté
- **THEN** aucun bloc « Résultats », aucune moyenne et aucune répartition ne lui sont affichés

### Requirement: Nombre de votes et moyenne
Le système SHALL afficher, pour le sprint choisi, le nombre de votes et la moyenne des notes, arrondie à une décimale avec une virgule, exprimée sur l'échelle actuelle de l'équipe (par exemple « 3,8 sur 5 »).

#### Scenario: Plusieurs votes
- **GIVEN** l'échelle vaut 5 et le sprint en cours a reçu les notes 3, 4, 4 et 5
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique 4 votes et une moyenne de « 4,0 sur 5 »

#### Scenario: Moyenne non entière
- **GIVEN** l'échelle vaut 5 et le sprint a reçu les notes 2, 4 et 5
- **WHEN** l'animateur affiche les résultats
- **THEN** la moyenne affichée est « 3,7 sur 5 »

#### Scenario: Aucun vote
- **GIVEN** le sprint en cours n'a reçu aucun vote
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique qu'aucun vote n'a encore été enregistré, sans moyenne ni répartition chiffrée

### Requirement: Répartition des notes
Le système SHALL afficher, pour le sprint choisi, le nombre de votes obtenus par chaque note de 1 à X, X étant l'échelle actuelle de l'équipe, y compris les notes qui n'ont reçu aucun vote.

#### Scenario: Répartition sur l'échelle
- **GIVEN** l'échelle vaut 5 et le sprint a reçu les notes 3, 4, 4 et 5
- **WHEN** l'animateur affiche les résultats
- **THEN** la répartition indique 0 vote pour 1 et 2, 1 vote pour 3, 2 votes pour 4 et 1 vote pour 5

### Requirement: Conversion des notes d'une autre échelle
Le système SHALL convertir à l'échelle actuelle les notes saisies sur une autre échelle, de façon linéaire, la note minimale et la note maximale de l'ancienne échelle correspondant à celles de la nouvelle. La moyenne utilise la valeur convertie exacte ; la répartition range chaque note convertie sur la note entière la plus proche (arrondi au demi supérieur). Le bloc MUST indiquer combien de notes ont été converties.

#### Scenario: Notes sur deux échelles
- **GIVEN** l'échelle actuelle vaut 10, Alice a noté 5 sur 5 et Bob 4 sur 10
- **WHEN** l'animateur affiche les résultats
- **THEN** la note d'Alice compte pour 10 sur 10
- **AND** la moyenne affichée est « 7,0 sur 10 »
- **AND** le bloc indique qu'1 note a été convertie depuis une autre échelle

#### Scenario: Note convertie non entière
- **GIVEN** l'échelle actuelle vaut 10 et Alice a noté 4 sur 5
- **WHEN** l'animateur affiche les résultats
- **THEN** la note d'Alice compte pour 7,75 dans la moyenne
- **AND** elle est rangée sur la note 8 dans la répartition

#### Scenario: Notes déjà sur l'échelle actuelle
- **GIVEN** toutes les notes du sprint ont été saisies sur l'échelle actuelle
- **WHEN** l'animateur affiche les résultats
- **THEN** aucune mention de conversion n'est affichée

### Requirement: Liste des votants sans leurs notes
Le système SHALL afficher les pseudos des personnes ayant voté pour le sprint choisi, par ordre alphabétique. Le système MUST NOT associer un pseudo à sa note, ni dans l'affichage ni dans les données transmises à l'interface.

#### Scenario: Votants affichés
- **GIVEN** Bob, alice et Carole ont voté pour le sprint en cours
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc affiche « alice, Bob, Carole »
- **AND** aucune note n'apparaît à côté d'un pseudo

### Requirement: Choix du sprint consulté
Le système SHALL proposer à l'animateur la liste des sprints de l'équipe, du plus récemment ouvert au plus ancien, et afficher les résultats du sprint choisi. Par défaut, le sprint consulté est le sprint en cours. Les résultats d'un sprint précédent sont exprimés sur l'échelle actuelle de l'équipe.

#### Scenario: Consultation d'un sprint précédent
- **GIVEN** l'équipe a les sprints « Sprint 1 » puis « Sprint 2 », « Sprint 2 » étant en cours
- **WHEN** l'animateur choisit « Sprint 1 » dans la liste
- **THEN** les résultats affichés sont ceux de « Sprint 1 »
- **AND** le sprint en cours reste « Sprint 2 » pour la saisie des ressentis

#### Scenario: Sprint consulté par défaut
- **WHEN** l'animateur se connecte ou ouvre un nouveau sprint
- **THEN** les résultats affichés sont ceux du sprint en cours

#### Scenario: Aucun sprint
- **GIVEN** l'équipe n'a encore aucun sprint
- **WHEN** l'animateur est connecté
- **THEN** le bloc « Résultats » indique qu'aucun sprint n'a encore été ouvert

### Requirement: Résultats toujours à jour
Le système SHALL mettre à jour les résultats affichés après chaque enregistrement de ressenti, après un changement d'échelle, et lorsqu'un ressenti est enregistré depuis un autre onglet du même navigateur, sans action de l'animateur.

#### Scenario: Vote de l'animateur
- **WHEN** l'animateur enregistre son propre ressenti
- **THEN** le nombre de votes, la moyenne et la répartition incluent immédiatement sa note

#### Scenario: Vote depuis un autre onglet
- **GIVEN** l'animateur affiche les résultats dans un onglet
- **WHEN** un membre enregistre son ressenti dans un autre onglet du même navigateur
- **THEN** les résultats de l'onglet de l'animateur se mettent à jour sans rechargement de la page

### Requirement: Résultats visibles sans défilement
Le système SHALL afficher, sur un écran d'ordinateur portable (zone de 1366 × 600 pixels), l'écran complet de l'animateur sans défilement, bloc « Résultats » compris : sprint en cours, saisie du ressenti, Pilotage et Résultats, avec une échelle de 10, un commentaire de 200 caractères et les messages de confirmation affichés.

#### Scenario: Écran animateur le plus chargé
- **GIVEN** l'échelle vaut 10, le commentaire fait 200 caractères, plusieurs votes sont enregistrés et les messages de confirmation du Pilotage et du ressenti sont affichés
- **WHEN** la vue équipe de l'animateur s'affiche dans une zone de 1366 × 600 pixels
- **THEN** le bloc « Résultats » est entièrement visible, avec la moyenne, la répartition et les votants
- **AND** la page ne présente aucun défilement vertical
