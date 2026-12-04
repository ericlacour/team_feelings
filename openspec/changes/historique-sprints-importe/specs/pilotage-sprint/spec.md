# Spec Delta

## MODIFIED Requirements

### Requirement: Ouverture d'un sprint
Le système SHALL permettre à l'animateur d'ouvrir un sprint en saisissant son libellé, non vide et d'au plus 30 caractères (espaces de début et de fin exclus). Le dernier sprint ouvert devient le sprint en cours de l'équipe ; les sprints précédents et leurs ressentis sont conservés. L'ouverture d'un sprint SHALL clore le sprint en cours s'il est encore ouvert. Le système MUST refuser un libellé déjà utilisé par un sprint clos de l'équipe ou par un sprint de son historique importé.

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

#### Scenario: Libellé déjà utilisé
- **GIVEN** le sprint « Sprint 11 » existe et il est clos
- **WHEN** l'animateur ouvre un sprint avec le libellé « sprint 11 »
- **THEN** l'ouverture est refusée
- **AND** un message indique que « Sprint 11 » existe déjà, qu'il est clos et qu'il faut choisir un autre libellé
- **AND** le sprint en cours est inchangé

#### Scenario: Libellé de l'historique importé
- **GIVEN** l'historique importé de l'équipe contient « Sprint 8 »
- **WHEN** l'animateur ouvre un sprint avec le libellé « sprint 8 »
- **THEN** l'ouverture est refusée
- **AND** un message indique que « Sprint 8 » figure déjà dans l'historique importé et qu'il faut choisir un autre libellé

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
