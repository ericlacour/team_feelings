# Spec Delta

## ADDED Requirements

### Requirement: Seuil d'anonymat des résultats
Le système MUST NOT afficher ni transmettre à l'interface la moyenne, l'humeur, la répartition ou la tendance d'un sprint ayant reçu moins de 3 votes, votes de l'animateur compris. Sous ce seuil, le bloc « Résultats » SHALL afficher le nombre de votes, les votants et le nombre de votes manquants.

#### Scenario: Deux votes
- **GIVEN** le sprint en cours a reçu 2 votes, dont celui de l'animateur
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique « Résultats visibles à partir de 3 votes : encore 1 vote à recueillir. »
- **AND** il affiche les 2 votants
- **AND** aucune moyenne, aucune humeur, aucune répartition et aucune tendance ne sont affichées ni transmises à l'interface

#### Scenario: Un vote
- **GIVEN** le sprint en cours a reçu 1 vote
- **WHEN** l'animateur affiche les résultats
- **THEN** le bloc indique « Résultats visibles à partir de 3 votes : encore 2 votes à recueillir. »

#### Scenario: Seuil atteint
- **GIVEN** le sprint en cours a reçu 2 votes
- **WHEN** un troisième ressenti est enregistré
- **THEN** la moyenne, l'humeur et la répartition des 3 votes s'affichent sans action de l'animateur

## MODIFIED Requirements

### Requirement: Nombre de votes et moyenne
Le système SHALL afficher, pour le sprint choisi, le nombre de votes et, dès que le seuil d'anonymat de 3 votes est atteint, la moyenne des notes, arrondie à une décimale avec une virgule, exprimée sur l'échelle actuelle de l'équipe (par exemple « 3,8 sur 5 »).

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
Le système SHALL afficher, pour le sprint choisi et dès que le seuil d'anonymat de 3 votes est atteint, le nombre de votes obtenus par chaque note de 1 à X, X étant l'échelle actuelle de l'équipe, y compris les notes qui n'ont reçu aucun vote.

#### Scenario: Répartition sur l'échelle
- **GIVEN** l'échelle vaut 5 et le sprint a reçu les notes 3, 4, 4 et 5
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

### Requirement: Tendance par rapport au sprint précédent
Le système SHALL afficher l'écart entre la moyenne du sprint choisi et celle du sprint ouvert juste avant, les deux exprimées sur l'échelle actuelle et arrondies à une décimale comme à l'affichage avant la soustraction : « ▲ +0,8 » en hausse, « ▼ −1,2 » en baisse, « = stable » pour un écart de 0,0. Le sprint précédent et sa moyenne MUST être indiqués dans le libellé accessible. Aucune tendance n'est affichée si le sprint choisi n'a pas de sprint précédent ou si l'un des deux sprints a reçu moins de 3 votes.

#### Scenario: Hausse
- **GIVEN** « Sprint 1 » a une moyenne de 6,3 sur 10 et « Sprint 2 », ouvert ensuite, une moyenne de 7,5 sur 10, chacun avec au moins 3 votes
- **WHEN** l'animateur affiche les résultats de « Sprint 2 »
- **THEN** la tendance affichée est « ▲ +1,2 »

#### Scenario: Écart calculé sur les moyennes affichées
- **GIVEN** le sprint précédent a une moyenne exacte de 6,25, affichée « 6,3 », et le sprint choisi une moyenne de 8,0, chacun avec au moins 3 votes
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
- **WHEN** l'animateur affiche les résultats du sprint choisi, qui en a reçu 3
- **THEN** aucune tendance n'est affichée

### Requirement: Résultats toujours à jour
Le système SHALL mettre à jour les résultats affichés après chaque enregistrement de ressenti, après un changement d'échelle, et lorsqu'un ressenti est enregistré depuis un autre onglet du même navigateur, sans action de l'animateur.

#### Scenario: Vote de l'animateur
- **GIVEN** le sprint en cours a déjà reçu 2 votes d'autres membres
- **WHEN** l'animateur enregistre son propre ressenti
- **THEN** le nombre de votes, la moyenne et la répartition incluent immédiatement sa note

#### Scenario: Vote depuis un autre onglet
- **GIVEN** l'animateur affiche les résultats dans un onglet
- **WHEN** un membre enregistre son ressenti dans un autre onglet du même navigateur
- **THEN** les résultats de l'onglet de l'animateur se mettent à jour sans rechargement de la page
