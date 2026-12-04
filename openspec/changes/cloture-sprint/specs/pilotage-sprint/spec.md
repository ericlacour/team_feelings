# Spec Delta

## ADDED Requirements

### Requirement: Clôture du sprint
Le système SHALL permettre à l'animateur de clore le sprint en cours, après une confirmation indiquant que l'action est définitive. Une fois clos, le sprint MUST NOT accepter de nouveau ressenti ni de modification de ressenti, et MUST NOT pouvoir être rouvert. Le sprint clos reste le sprint affiché à l'équipe jusqu'à l'ouverture du sprint suivant.

#### Scenario: Clôture confirmée
- **GIVEN** le sprint en cours « Sprint 12 » est ouvert et a reçu 4 votes
- **WHEN** l'animateur clique sur « Clore le sprint » et confirme
- **THEN** « Sprint 12 » est clos
- **AND** le bloc Pilotage indique « « Sprint 12 » est clos. »
- **AND** « Sprint 12 » reste affiché à l'équipe comme sprint clos

#### Scenario: Clôture annulée
- **WHEN** l'animateur clique sur « Clore le sprint » puis annule la confirmation
- **THEN** le sprint en cours reste ouvert

#### Scenario: Confirmation sous le seuil d'anonymat
- **GIVEN** le sprint en cours a reçu 2 votes
- **WHEN** l'animateur clique sur « Clore le sprint »
- **THEN** la confirmation indique qu'avec 2 votes les résultats ne seront jamais affichés (3 votes minimum)

#### Scenario: Aucun sprint à clore
- **GIVEN** l'équipe n'a aucun sprint, ou le sprint en cours est déjà clos
- **WHEN** l'animateur est connecté
- **THEN** le bouton « Clore le sprint » est indisponible

#### Scenario: Clôture réservée à l'animateur
- **WHEN** un membre est connecté
- **THEN** aucune commande de clôture ne lui est proposée

## MODIFIED Requirements

### Requirement: Ouverture d'un sprint
Le système SHALL permettre à l'animateur d'ouvrir un sprint en saisissant son libellé, non vide et d'au plus 30 caractères (espaces de début et de fin exclus). Le dernier sprint ouvert devient le sprint en cours de l'équipe ; les sprints précédents et leurs ressentis sont conservés. L'ouverture d'un sprint SHALL clore le sprint en cours s'il est encore ouvert. Le système MUST refuser un libellé déjà utilisé par un sprint clos de l'équipe.

#### Scenario: Ouverture d'un nouveau sprint
- **WHEN** l'animateur saisit le libellé « Sprint 12 » et valide
- **THEN** « Sprint 12 » devient le sprint en cours de l'équipe
- **AND** tous les membres de l'équipe voient « Sprint 12 » comme sprint en cours

#### Scenario: Le sprint précédent est clos automatiquement
- **GIVEN** le sprint en cours « Sprint 11 » est ouvert
- **WHEN** l'animateur ouvre le sprint « Sprint 12 »
- **THEN** « Sprint 11 » est clos
- **AND** le bloc Pilotage indique « « Sprint 11 » est clos et « Sprint 12 » est le sprint en cours. »

#### Scenario: Libellé vide
- **WHEN** l'animateur valide un libellé vide
- **THEN** l'ouverture est refusée
- **AND** un message indique que le libellé est obligatoire

#### Scenario: Libellé d'un sprint clos
- **GIVEN** le sprint « Sprint 11 » existe et il est clos
- **WHEN** l'animateur ouvre un sprint avec le libellé « sprint 11 »
- **THEN** l'ouverture est refusée
- **AND** un message indique que « Sprint 11 » existe déjà, qu'il est clos et qu'il faut choisir un autre libellé
- **AND** le sprint en cours est inchangé

#### Scenario: Libellé du sprint en cours ouvert
- **GIVEN** le sprint en cours « Sprint 12 » est ouvert et a reçu des ressentis
- **WHEN** l'animateur ouvre un sprint avec le libellé « Sprint 12 »
- **THEN** « Sprint 12 » reste le sprint en cours, ouvert, avec ses ressentis

#### Scenario: Libellé de 30 caractères
- **WHEN** l'animateur saisit un libellé de exactement 30 caractères et valide
- **THEN** le sprint est ouvert avec ce libellé complet

#### Scenario: Libellé trop long
- **WHEN** l'animateur tente de saisir un libellé de plus de 30 caractères
- **THEN** la saisie s'arrête à 30 caractères dans le champ
- **AND** un libellé de plus de 30 caractères reçu par le système est refusé avec un message indiquant la limite de 30 caractères

### Requirement: Commentaire global du sprint
Le système SHALL permettre à l'animateur de saisir, modifier ou effacer un commentaire global d'au plus 200 caractères (espaces de début et de fin exclus) pour le sprint en cours, qu'il soit ouvert ou clos. Les membres MUST voir ce commentaire en lecture seule et MUST NOT pouvoir le modifier.

#### Scenario: Saisie du commentaire par l'animateur
- **GIVEN** le sprint en cours est « Sprint 12 »
- **WHEN** l'animateur saisit le commentaire « Bonne livraison malgré les absences » et enregistre
- **THEN** le commentaire est associé au « Sprint 12 »

#### Scenario: Commentaire après la clôture
- **GIVEN** le sprint en cours « Sprint 12 » est clos
- **WHEN** l'animateur saisit le commentaire « Synthèse de la rétro » et enregistre
- **THEN** le commentaire est associé au « Sprint 12 »
- **AND** les membres le voient en lecture seule

#### Scenario: Consultation par un membre
- **GIVEN** le « Sprint 12 » a un commentaire global
- **WHEN** un membre de l'équipe est connecté
- **THEN** il voit le commentaire
- **AND** aucune commande de modification du commentaire ne lui est proposée

#### Scenario: Aucun sprint ouvert
- **GIVEN** l'équipe n'a encore aucun sprint
- **WHEN** l'animateur est connecté
- **THEN** la saisie du commentaire n'est pas disponible tant qu'aucun sprint n'est ouvert

#### Scenario: Compteur de caractères
- **WHEN** l'animateur a saisi 150 caractères dans le commentaire
- **THEN** l'écran indique qu'il reste 50 caractères

#### Scenario: Commentaire trop long
- **WHEN** l'animateur tente de saisir un commentaire de plus de 200 caractères
- **THEN** la saisie s'arrête à 200 caractères dans le champ
- **AND** un commentaire de plus de 200 caractères reçu par le système est refusé avec un message indiquant la limite de 200 caractères
