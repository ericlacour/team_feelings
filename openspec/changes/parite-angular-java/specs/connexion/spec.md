## MODIFIED Requirements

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
