# Spec Delta

## ADDED Requirements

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
Le système SHALL afficher l'écart entre la moyenne du sprint choisi et celle du sprint ouvert juste avant, les deux exprimées sur l'échelle actuelle et arrondies à une décimale comme à l'affichage avant la soustraction : « ▲ +0,8 » en hausse, « ▼ −1,2 » en baisse, « = stable » pour un écart de 0,0. Le sprint précédent et sa moyenne MUST être indiqués dans le libellé accessible. Aucune tendance n'est affichée si le sprint choisi n'a pas de sprint précédent ou si celui-ci n'a reçu aucun vote.

#### Scenario: Hausse
- **GIVEN** « Sprint 1 » a une moyenne de 6,3 sur 10 et « Sprint 2 », ouvert ensuite, une moyenne de 7,5 sur 10
- **WHEN** l'animateur affiche les résultats de « Sprint 2 »
- **THEN** la tendance affichée est « ▲ +1,2 »

#### Scenario: Écart calculé sur les moyennes affichées
- **GIVEN** le sprint précédent a une moyenne exacte de 6,25, affichée « 6,3 », et le sprint choisi une moyenne de 8,0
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

### Requirement: Répartition en jetons
Le système SHALL représenter la répartition par une pile de jetons au-dessus de chaque note de 1 à X, un jeton par vote. Au-delà de 5 votes sur une même note, la pile MUST afficher 4 jetons suivis de « +n ». Chaque note MUST disposer d'un texte accessible de la forme « note 4 : 2 votes ».

#### Scenario: Pile de jetons
- **GIVEN** l'échelle vaut 7 et 6 personnes ont donné la note 6
- **WHEN** l'animateur affiche les résultats
- **THEN** la note 6 montre 4 jetons et « +2 »
- **AND** son texte accessible est « note 6 : 6 votes »
