# connexion Specification

## Purpose

Permettre à une personne de s'identifier simplement par un pseudo, de rejoindre son équipe et d'indiquer son rôle (membre ou animateur), sans gestion de comptes utilisateurs.

## Requirements

### Requirement: Connexion par pseudo et équipe
Le système SHALL permettre de se connecter en saisissant un pseudo et un nom d'équipe, sans mot de passe. Les deux champs MUST être non vides après suppression des espaces en début et fin, et MUST NOT dépasser 40 caractères.

#### Scenario: Connexion réussie
- **WHEN** l'utilisateur saisit le pseudo « Alice » et l'équipe « Licorne » puis valide
- **THEN** il est connecté à l'équipe « Licorne » sous le pseudo « Alice »

#### Scenario: Pseudo manquant
- **WHEN** l'utilisateur valide avec un pseudo vide ou composé uniquement d'espaces
- **THEN** la connexion est refusée
- **AND** un message indique que le pseudo est obligatoire

#### Scenario: Équipe manquante
- **WHEN** l'utilisateur valide avec un nom d'équipe vide
- **THEN** la connexion est refusée
- **AND** un message indique que le nom d'équipe est obligatoire

#### Scenario: Pseudo ou équipe trop long
- **WHEN** l'utilisateur tente de saisir un pseudo ou un nom d'équipe de plus de 40 caractères
- **THEN** la saisie s'arrête à 40 caractères dans le champ
- **AND** un pseudo ou un nom d'équipe de plus de 40 caractères reçu par le système est refusé avec un message indiquant la limite de 40 caractères

### Requirement: Création implicite de l'équipe
Le système SHALL créer l'équipe lors de la première connexion avec un nom d'équipe inconnu, avec une échelle par défaut de 5. Les noms d'équipe MUST être comparés sans tenir compte de la casse ni des espaces en début et fin.

#### Scenario: Première connexion à une nouvelle équipe
- **WHEN** l'utilisateur se connecte à l'équipe « Licorne » qui n'existe pas encore
- **THEN** l'équipe « Licorne » est créée avec une échelle de 1 à 5

#### Scenario: Équipe existante avec une casse différente
- **GIVEN** l'équipe « Licorne » existe
- **WHEN** l'utilisateur se connecte à l'équipe « licorne »
- **THEN** il rejoint l'équipe « Licorne » existante, avec son échelle actuelle

### Requirement: Choix du rôle
Le système SHALL demander à la connexion si la personne est membre ou animateur, avec « membre » par défaut. Le rôle est déclaratif : le système MUST NOT le vérifier.

#### Scenario: Connexion en tant qu'animateur
- **WHEN** l'utilisateur se connecte en cochant « Je suis l'animateur »
- **THEN** il accède aux actions réservées à l'animateur
- **AND** il accède aussi à la saisie de son ressenti

#### Scenario: Connexion en tant que membre
- **WHEN** l'utilisateur se connecte sans cocher « Je suis l'animateur »
- **THEN** il accède à la saisie de son ressenti
- **AND** les actions réservées à l'animateur ne lui sont pas proposées

### Requirement: Session et déconnexion
Le système SHALL conserver la session (pseudo, équipe, rôle) après un rechargement de la page, jusqu'à la déconnexion.

#### Scenario: Rechargement de la page
- **GIVEN** Alice est connectée à l'équipe « Licorne »
- **WHEN** elle recharge la page
- **THEN** elle est toujours connectée avec le même pseudo, la même équipe et le même rôle

#### Scenario: Déconnexion
- **WHEN** l'utilisateur connecté clique sur « Se déconnecter »
- **THEN** l'écran de connexion s'affiche
- **AND** les données de l'équipe (échelle, sprints, ressentis) sont conservées
