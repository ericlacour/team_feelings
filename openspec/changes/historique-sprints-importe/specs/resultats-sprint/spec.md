# Spec Delta

## MODIFIED Requirements

### Requirement: Résultats réservés à l'animateur
Le système SHALL afficher un bloc « Résultats » à une personne connectée en tant qu'animateur. Le système MUST NOT afficher ce bloc ni aucun résultat agrégé à un membre, à une seule exception : la moyenne des sprints clos ayant atteint le seuil d'anonymat, présentée dans la vue « Historique » (capacité `historique-sprints`).

#### Scenario: Animateur connecté
- **GIVEN** l'équipe a un sprint ouvert
- **WHEN** l'animateur est connecté
- **THEN** le bloc « Résultats » est affiché

#### Scenario: Membre connecté
- **WHEN** un membre est connecté
- **THEN** aucun bloc « Résultats », aucune moyenne et aucune répartition ne lui sont affichés en dehors de la vue « Historique »

#### Scenario: Membre dans la vue Historique
- **GIVEN** le sprint « Sprint 9 » est clos avec 4 votes
- **WHEN** un membre ouvre la vue « Historique »
- **THEN** il voit la moyenne de « Sprint 9 »
- **AND** il ne voit ni sa répartition, ni ses votants, ni le bloc « Résultats »

### Requirement: Tendance par rapport au sprint précédent
Le système SHALL afficher l'écart entre la moyenne du sprint choisi et celle du sprint ouvert juste avant, les deux exprimées sur l'échelle actuelle et arrondies à une décimale comme à l'affichage avant la soustraction : « ▲ +0,8 » en hausse, « ▼ −1,2 » en baisse, « = stable » pour un écart de 0,0. Le sprint précédent et sa moyenne MUST être indiqués dans le libellé accessible. Aucune tendance n'est affichée si le sprint choisi n'a pas de sprint précédent, s'il est encore ouvert, ou si l'un des deux sprints a reçu moins de 3 votes. Le sprint précédent du premier sprint de l'application est le sprint importé le plus récent, considéré comme ayant atteint le seuil.

#### Scenario: Hausse
- **GIVEN** « Sprint 1 » a une moyenne de 6,3 sur 10 et « Sprint 2 », ouvert ensuite, une moyenne de 7,5 sur 10, les deux étant clos avec au moins 3 votes
- **WHEN** l'animateur affiche les résultats de « Sprint 2 »
- **THEN** la tendance affichée est « ▲ +1,2 »

#### Scenario: Écart calculé sur les moyennes affichées
- **GIVEN** le sprint précédent a une moyenne exacte de 6,25, affichée « 6,3 », et le sprint choisi une moyenne de 8,0, les deux étant clos avec au moins 3 votes
- **WHEN** l'animateur affiche les résultats du sprint choisi
- **THEN** la tendance affichée est « ▲ +1,7 »

#### Scenario: Premier sprint
- **GIVEN** « Sprint 1 » est le premier sprint de l'équipe et l'équipe n'a pas d'historique importé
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

#### Scenario: Premier sprint après un historique importé
- **GIVEN** le sprint importé le plus récent est « Sprint 8 », avec une moyenne de 3,9 sur 5, et « Sprint 9 », premier sprint de l'application, est clos avec une moyenne de 4,2 sur 5
- **WHEN** l'animateur affiche les résultats de « Sprint 9 »
- **THEN** la tendance affichée est « ▲ +0,3 »
- **AND** son libellé accessible indique « Sprint 8 » et sa moyenne
