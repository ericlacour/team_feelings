# Spec Delta

## ADDED Requirements

### Requirement: Sprint en cours visible sans défilement
Le système SHALL afficher le sprint en cours (libellé, commentaire de l'animateur, sélecteur de note et bouton de validation) sans défilement, pour un membre comme pour l'animateur, sur un écran d'ordinateur portable (zone d'affichage de 1366 × 650 pixels) et sur un téléphone (390 × 844 pixels).

#### Scenario: Animateur sur ordinateur portable
- **GIVEN** l'animateur est connecté, un sprint est ouvert avec un commentaire de 200 caractères et l'échelle vaut 10
- **WHEN** la vue équipe s'affiche dans une zone de 1366 × 650 pixels
- **THEN** le libellé du sprint, le commentaire, toutes les notes et le bouton « Valider mon ressenti » sont visibles sans défilement
- **AND** le bloc Pilotage reste affiché sur le même écran

#### Scenario: Membre sur téléphone
- **GIVEN** un membre est connecté, un sprint est ouvert avec un commentaire de 200 caractères et l'échelle vaut 10
- **WHEN** la vue équipe s'affiche dans une zone de 390 × 844 pixels
- **THEN** le libellé du sprint, le commentaire, toutes les notes et le bouton « Valider mon ressenti » sont visibles sans défilement

#### Scenario: Animateur sur téléphone
- **GIVEN** l'animateur est connecté et un sprint est ouvert
- **WHEN** la vue équipe s'affiche dans une zone de 390 × 844 pixels
- **THEN** le sprint en cours et la saisie du ressenti apparaissent avant le bloc Pilotage
