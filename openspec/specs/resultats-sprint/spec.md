# resultats-sprint Specification

## Purpose

Permettre à l'animateur d'exploiter les ressentis recueillis : pour le sprint en cours ou un sprint précédent, voir le nombre de votes, la moyenne, la répartition des notes et qui a voté, sans lever l'anonymat des notes.

## Requirements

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
Le système SHALL afficher, pour le sprint choisi, le nombre de votes et, dès que le sprint est clos et que le seuil d'anonymat de 3 votes est atteint, la moyenne des notes, arrondie à une décimale avec une virgule, exprimée sur l'échelle actuelle de l'équipe (par exemple « 3,8 sur 5 »).

#### Scenario: Plusieurs votes
- **GIVEN** l'échelle vaut 5 et le sprint choisi, clos, a reçu les notes 3, 4, 4 et 5
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique 4 votes et une moyenne de « 4,0 sur 5 »

#### Scenario: Moyenne non entière
- **GIVEN** l'échelle vaut 5 et le sprint choisi, clos, a reçu les notes 2, 4 et 5
- **WHEN** l'animateur affiche les résultats
- **THEN** la moyenne affichée est « 3,7 sur 5 »

#### Scenario: Aucun vote
- **GIVEN** le sprint choisi n'a reçu aucun vote
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique qu'aucun vote n'a encore été enregistré, sans moyenne ni répartition chiffrée

### Requirement: Répartition des notes
Le système SHALL afficher, pour le sprint choisi et dès que ce sprint est clos et que le seuil d'anonymat de 3 votes est atteint, le nombre de votes obtenus par chaque note de 1 à X, X étant l'échelle actuelle de l'équipe, y compris les notes qui n'ont reçu aucun vote.

#### Scenario: Répartition sur l'échelle
- **GIVEN** l'échelle vaut 5 et le sprint choisi, clos, a reçu les notes 3, 4, 4 et 5
- **WHEN** l'animateur affiche les résultats
- **THEN** la répartition indique 0 vote pour 1 et 2, 1 vote pour 3, 2 votes pour 4 et 1 vote pour 5

### Requirement: Conversion des notes d'une autre échelle
Le système SHALL convertir à l'échelle actuelle les notes saisies sur une autre échelle, de façon linéaire, la note minimale et la note maximale de l'ancienne échelle correspondant à celles de la nouvelle. La moyenne utilise la valeur convertie exacte ; la répartition range chaque note convertie sur la note entière la plus proche (arrondi au demi supérieur). Le bloc MUST indiquer combien de notes ont été converties.

#### Scenario: Notes sur deux échelles
- **GIVEN** l'échelle actuelle vaut 10, Alice a noté 5 sur 5, Bob 4 sur 10 et Carole 7 sur 10
- **WHEN** l'animateur affiche les résultats
- **THEN** la note d'Alice compte pour 10 sur 10
- **AND** la moyenne affichée est « 7,0 sur 10 »
- **AND** le bloc indique qu'1 note a été convertie depuis une autre échelle

#### Scenario: Note convertie non entière
- **GIVEN** l'échelle actuelle vaut 10, Alice a noté 4 sur 5, Bob et Carole 1 sur 10
- **WHEN** l'animateur affiche les résultats
- **THEN** la note d'Alice compte pour 7,75 dans la moyenne, affichée « 3,3 sur 10 »
- **AND** elle est rangée sur la note 8 dans la répartition

#### Scenario: Notes déjà sur l'échelle actuelle
- **GIVEN** toutes les notes du sprint ont été saisies sur l'échelle actuelle
- **WHEN** l'animateur affiche les résultats
- **THEN** aucune mention de conversion n'est affichée

#### Scenario: Conversion sous le seuil
- **GIVEN** l'échelle actuelle vaut 10 et le sprint a reçu 2 votes, dont un sur 5
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique qu'1 note a été convertie depuis une autre échelle, sans moyenne ni répartition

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
Le système SHALL mettre à jour les résultats affichés (nombre de votes et votants tant que le sprint est ouvert, résultats chiffrés une fois le sprint clos) après chaque enregistrement de ressenti, après un changement d'échelle, après la clôture d'un sprint, et lorsqu'un ressenti est enregistré, l'échelle modifiée ou un sprint clos depuis un autre onglet ou un autre poste, sans action de l'animateur.

#### Scenario: Vote de l'animateur
- **GIVEN** le sprint en cours est ouvert et a déjà reçu 2 votes d'autres membres
- **WHEN** l'animateur enregistre son propre ressenti
- **THEN** le nombre de votes et la liste des votants l'incluent immédiatement
- **AND** aucune moyenne ni répartition n'est affichée

#### Scenario: Vote depuis un autre onglet
- **GIVEN** l'animateur affiche les résultats du sprint en cours, ouvert, dans un onglet
- **WHEN** un membre enregistre son ressenti dans un autre onglet du même navigateur
- **THEN** le nombre de votes et les votants de l'onglet de l'animateur se mettent à jour sans rechargement de la page

#### Scenario: Changement d'échelle après la clôture
- **GIVEN** le sprint choisi est clos avec au moins 3 votes et l'échelle vaut 5
- **WHEN** l'animateur passe l'échelle à 10
- **THEN** la moyenne et la répartition sont recalculées sur 10 à partir des mêmes votes

#### Scenario: Vote depuis un autre poste
- **GIVEN** l'animateur affiche les résultats du sprint en cours, ouvert, sur son poste
- **WHEN** un membre enregistre son ressenti depuis son propre poste
- **THEN** le nombre de votes et les votants de l'écran de l'animateur se mettent à jour sans rechargement de la page

#### Scenario: Clôture depuis un autre poste
- **GIVEN** l'animateur affiche les résultats du sprint en cours, ouvert avec 3 votes, sur deux postes
- **WHEN** il clôt le sprint depuis l'un des deux
- **THEN** l'autre poste affiche la moyenne, l'humeur et la répartition sans rechargement de la page

### Requirement: Résultats visibles sans défilement
Le système SHALL afficher, sur un écran d'ordinateur portable (zone de 1366 × 600 pixels), l'écran complet de l'animateur sans défilement, bloc « Résultats » compris : sprint en cours, saisie du ressenti, Pilotage (bouton « Clore le sprint » compris) et Résultats, avec une échelle de 10, un commentaire de 200 caractères et les messages de confirmation affichés.

#### Scenario: Écran animateur le plus chargé
- **GIVEN** l'échelle vaut 10, le commentaire fait 200 caractères, le sprint consulté est clos avec plusieurs votes et les messages de confirmation du Pilotage et du ressenti sont affichés
- **WHEN** la vue équipe de l'animateur s'affiche dans une zone de 1366 × 600 pixels
- **THEN** le bloc « Résultats » est entièrement visible, avec la moyenne, la répartition et les votants
- **AND** le bloc Pilotage est entièrement visible, bouton « Clore le sprint » compris
- **AND** la page ne présente aucun défilement vertical

### Requirement: Moyenne présentée en jauge
Le système SHALL présenter la moyenne du sprint choisi au centre d'une jauge graduée de 1 à X, X étant l'échelle actuelle, remplie jusqu'à la moyenne, avec le nombre de votes. La moyenne MUST rester affichée en chiffres (une décimale, virgule).

#### Scenario: Jauge remplie jusqu'à la moyenne
- **GIVEN** l'échelle vaut 10 et le sprint a reçu les notes 5, 6, 7, 8, 9 et 10
- **WHEN** l'animateur affiche les résultats
- **THEN** la jauge, graduée de 1 à 10, est remplie jusqu'à 7,5
- **AND** son centre affiche « 7,5 », « sur 10 » et « 6 votes »

### Requirement: Humeur de l'équipe
Le système SHALL traduire la moyenne en une humeur, selon sa position sur l'échelle (moyenne − 1) / (X − 1) : moins de 0,2 « Sprint difficile », moins de 0,4 « Mitigé », moins de 0,6 « Correct », moins de 0,8 « Bonne humeur », au-delà « Excellent ».

#### Scenario: Bonne humeur
- **GIVEN** l'échelle vaut 10 et la moyenne vaut 7,5
- **WHEN** l'animateur affiche les résultats
- **THEN** l'humeur affichée est « Bonne humeur »

#### Scenario: Sprint difficile
- **GIVEN** l'échelle vaut 5 et la moyenne vaut 1,5
- **WHEN** l'animateur affiche les résultats
- **THEN** l'humeur affichée est « Sprint difficile »

### Requirement: Tendance par rapport au sprint précédent
Le système SHALL afficher l'écart entre la moyenne du sprint choisi et celle du sprint ouvert juste avant, les deux exprimées sur l'échelle actuelle et arrondies à une décimale comme à l'affichage avant la soustraction : « ▲ +0,8 » en hausse, « ▼ −1,2 » en baisse, « = stable » pour un écart de 0,0. Le sprint précédent et sa moyenne MUST être indiqués dans le libellé accessible. Aucune tendance n'est affichée si le sprint choisi n'a pas de sprint précédent, s'il est encore ouvert, ou si l'un des deux sprints a reçu moins de 3 votes.

#### Scenario: Hausse
- **GIVEN** « Sprint 1 » a une moyenne de 6,3 sur 10 et « Sprint 2 », ouvert ensuite, une moyenne de 7,5 sur 10, les deux étant clos avec au moins 3 votes
- **WHEN** l'animateur affiche les résultats de « Sprint 2 »
- **THEN** la tendance affichée est « ▲ +1,2 »

#### Scenario: Écart calculé sur les moyennes affichées
- **GIVEN** le sprint précédent a une moyenne exacte de 6,25, affichée « 6,3 », et le sprint choisi une moyenne de 8,0, les deux étant clos avec au moins 3 votes
- **WHEN** l'animateur affiche les résultats du sprint choisi
- **THEN** la tendance affichée est « ▲ +1,7 »

#### Scenario: Premier sprint
- **GIVEN** « Sprint 1 » est le premier sprint de l'équipe
- **WHEN** l'animateur affiche ses résultats
- **THEN** aucune tendance n'est affichée

#### Scenario: Sprint précédent sans vote
- **GIVEN** le sprint ouvert avant le sprint choisi n'a reçu aucun vote
- **WHEN** l'animateur affiche les résultats
- **THEN** aucune tendance n'est affichée

#### Scenario: Sprint précédent sous le seuil
- **GIVEN** le sprint ouvert avant le sprint choisi a reçu 2 votes
- **WHEN** l'animateur affiche les résultats du sprint choisi, clos avec 3 votes
- **THEN** aucune tendance n'est affichée

#### Scenario: Sprint choisi encore ouvert
- **GIVEN** le sprint précédent est clos avec 3 votes et le sprint choisi est ouvert avec 5 votes
- **WHEN** l'animateur affiche les résultats du sprint choisi
- **THEN** aucune tendance n'est affichée

### Requirement: Répartition en jetons
Le système SHALL représenter la répartition par une pile de jetons au-dessus de chaque note de 1 à X, un jeton par vote. Au-delà de 5 votes sur une même note, la pile MUST afficher 4 jetons suivis de « +n ». Chaque note MUST disposer d'un texte accessible de la forme « note 4 : 2 votes ».

#### Scenario: Pile de jetons
- **GIVEN** l'échelle vaut 7 et 6 personnes ont donné la note 6
- **WHEN** l'animateur affiche les résultats
- **THEN** la note 6 montre 4 jetons et « +2 »
- **AND** son texte accessible est « note 6 : 6 votes »

### Requirement: Seuil d'anonymat des résultats
Le système MUST NOT afficher ni transmettre à l'interface la moyenne, l'humeur, la répartition ou la tendance d'un sprint ayant reçu moins de 3 votes, votes de l'animateur compris, même une fois ce sprint clos. Pour un sprint clos sous ce seuil, le bloc « Résultats » SHALL afficher le nombre de votes, les votants et indiquer que les résultats ne seront pas affichés.

#### Scenario: Deux votes
- **GIVEN** le sprint choisi est clos et a reçu 2 votes, dont celui de l'animateur
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique « Sprint clos avec 2 votes : résultats non affichés (3 votes minimum). »
- **AND** il affiche les 2 votants
- **AND** aucune moyenne, aucune humeur, aucune répartition et aucune tendance ne sont affichées ni transmises à l'interface

#### Scenario: Un vote
- **GIVEN** le sprint choisi est clos et a reçu 1 vote
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique « Sprint clos avec 1 vote : résultats non affichés (3 votes minimum). »

#### Scenario: Seuil atteint
- **GIVEN** le sprint en cours est ouvert et a reçu 3 votes
- **WHEN** l'animateur clôt le sprint
- **THEN** la moyenne, l'humeur et la répartition des 3 votes s'affichent sans autre action de l'animateur

#### Scenario: Sprint ouvert sous le seuil
- **GIVEN** le sprint en cours est ouvert et a reçu 2 votes
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique « 2 votes pour l'instant. Les résultats s'afficheront à la clôture du sprint, à partir de 3 votes. »

### Requirement: Résultats affichés à la clôture du sprint
Le système MUST NOT afficher ni transmettre à l'interface la moyenne, l'humeur, la jauge, la répartition ou la tendance d'un sprint ouvert. Tant que le sprint est ouvert, le bloc « Résultats » SHALL afficher le nombre de votes, les votants, la mention de conversion le cas échéant, et indiquer que les résultats s'afficheront à la clôture. Les résultats chiffrés d'un sprint clos ayant atteint le seuil d'anonymat SHALL s'afficher dès sa clôture, sans action supplémentaire.

#### Scenario: Sprint ouvert avec plusieurs votes
- **GIVEN** le sprint en cours est ouvert et a reçu 4 votes
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique « 4 votes pour l'instant. Les résultats s'afficheront à la clôture du sprint, à partir de 3 votes. »
- **AND** il affiche les 4 votants
- **AND** aucune moyenne, aucune humeur, aucune répartition et aucune tendance ne sont affichées ni transmises à l'interface

#### Scenario: Clôture d'un sprint au seuil
- **GIVEN** le sprint en cours est ouvert et a reçu les notes 3, 4, 4 et 5 sur 5
- **WHEN** l'animateur clôt le sprint
- **THEN** le bloc affiche immédiatement 4 votes, la moyenne « 4,0 sur 5 », l'humeur et la répartition

#### Scenario: Résultats figés après la clôture
- **GIVEN** le sprint « Sprint 12 » est clos avec 4 votes
- **WHEN** un membre tente d'enregistrer un ressenti pour « Sprint 12 »
- **THEN** le nombre de votes, la moyenne et la répartition affichés pour « Sprint 12 » sont inchangés

#### Scenario: Sprint clos par l'ouverture du suivant
- **GIVEN** « Sprint 11 » a reçu 3 votes et était encore ouvert
- **WHEN** l'animateur ouvre « Sprint 12 » puis choisit « Sprint 11 » dans la liste des sprints
- **THEN** les résultats chiffrés de « Sprint 11 » sont affichés

#### Scenario: Libellés de la liste des sprints
- **WHEN** l'animateur ouvre la liste des sprints
- **THEN** le sprint en cours porte « (en cours) » s'il est ouvert et « (clos) » s'il est clos
