# pilotage-sprint Specification

## Purpose

Donner à l'animateur de l'équipe les moyens de piloter le recueil du ressenti : régler l'échelle de notation de l'équipe, ouvrir un sprint par son libellé et rédiger le commentaire global du sprint.

## Requirements

### Requirement: Réglage de l'échelle de l'équipe
Le système SHALL permettre à l'animateur de définir la note maximale X de l'échelle de son équipe, un entier compris entre 3 et 10 inclus. L'échelle s'applique à tous les sprints suivants de l'équipe.

#### Scenario: Modification valide de l'échelle
- **GIVEN** l'animateur de l'équipe « Licorne » est connecté et l'échelle vaut 5
- **WHEN** il règle l'échelle à 10 et enregistre
- **THEN** l'échelle de l'équipe « Licorne » vaut 10
- **AND** les membres se voient proposer des notes de 1 à 10

#### Scenario: Valeur hors bornes
- **WHEN** l'animateur tente de régler l'échelle à 2 ou à 11
- **THEN** la modification est refusée
- **AND** un message indique que l'échelle doit être comprise entre 3 et 10

### Requirement: Échelle réservée à l'animateur
Le système MUST NOT permettre à un membre de modifier l'échelle de l'équipe.

#### Scenario: Un membre ne peut pas modifier l'échelle
- **WHEN** un membre est connecté
- **THEN** aucune commande de modification de l'échelle ne lui est proposée

### Requirement: Conservation des ressentis lors d'un changement d'échelle
Le système SHALL enregistrer avec chaque ressenti l'échelle en vigueur au moment de la saisie. Un changement d'échelle MUST NOT modifier les ressentis déjà saisis.

#### Scenario: Changement d'échelle après des saisies
- **GIVEN** Alice a noté le sprint 4 sur 5
- **WHEN** l'animateur passe l'échelle à 10
- **THEN** le ressenti d'Alice reste « 4 sur 5 »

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
