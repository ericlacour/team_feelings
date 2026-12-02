# Spec Delta

## MODIFIED Requirements

### Requirement: Ouverture d'un sprint
Le système SHALL permettre à l'animateur d'ouvrir un sprint en saisissant son libellé, non vide et d'au plus 30 caractères (espaces de début et de fin exclus). Le dernier sprint ouvert devient le sprint en cours de l'équipe ; les sprints précédents et leurs ressentis sont conservés.

#### Scenario: Ouverture d'un nouveau sprint
- **WHEN** l'animateur saisit le libellé « Sprint 12 » et valide
- **THEN** « Sprint 12 » devient le sprint en cours de l'équipe
- **AND** tous les membres de l'équipe voient « Sprint 12 » comme sprint en cours

#### Scenario: Libellé vide
- **WHEN** l'animateur valide un libellé vide
- **THEN** l'ouverture est refusée
- **AND** un message indique que le libellé est obligatoire

#### Scenario: Libellé déjà utilisé
- **GIVEN** le sprint « Sprint 11 » existe déjà dans l'équipe
- **WHEN** l'animateur ouvre un sprint avec le libellé « Sprint 11 »
- **THEN** « Sprint 11 » redevient le sprint en cours, avec ses ressentis existants

#### Scenario: Libellé de 30 caractères
- **WHEN** l'animateur saisit un libellé de exactement 30 caractères et valide
- **THEN** le sprint est ouvert avec ce libellé complet

#### Scenario: Libellé trop long
- **WHEN** l'animateur tente de saisir un libellé de plus de 30 caractères
- **THEN** la saisie s'arrête à 30 caractères dans le champ
- **AND** un libellé de plus de 30 caractères reçu par le système est refusé avec un message indiquant la limite de 30 caractères

### Requirement: Commentaire global du sprint
Le système SHALL permettre à l'animateur de saisir, modifier ou effacer un commentaire global d'au plus 200 caractères (espaces de début et de fin exclus) pour le sprint en cours. Les membres MUST voir ce commentaire en lecture seule et MUST NOT pouvoir le modifier.

#### Scenario: Saisie du commentaire par l'animateur
- **GIVEN** le sprint en cours est « Sprint 12 »
- **WHEN** l'animateur saisit le commentaire « Bonne livraison malgré les absences » et enregistre
- **THEN** le commentaire est associé au « Sprint 12 »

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
