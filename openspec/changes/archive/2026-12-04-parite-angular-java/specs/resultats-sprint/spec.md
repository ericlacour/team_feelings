## MODIFIED Requirements

### Requirement: Résultats toujours à jour
Le système SHALL mettre à jour les résultats affichés (nombre de votes et votants tant que le sprint est ouvert, résultats chiffrés une fois le sprint clos) après chaque enregistrement de ressenti, après un changement d'échelle, après la clôture d'un sprint, et lorsqu'un ressenti est enregistré, l'échelle modifiée ou un sprint clos depuis un autre onglet ou un autre poste, sans action de l'animateur.

#### Scenario: Vote de l'animateur
- **GIVEN** le sprint en cours est ouvert et a déjà reçu 2 votes d'autres membres
- **WHEN** l'animateur enregistre son propre ressenti
- **THEN** le nombre de votes et la liste des votants l'incluent immédiatement
- **AND** aucune moyenne ni répartition n'est affichée

#### Scenario: Vote depuis un autre onglet
- **GIVEN** l'animateur affiche les résultats du sprint en cours, ouvert, dans un onglet
- **WHEN** un membre enregistre son ressenti dans un autre onglet du même navigateur
- **THEN** le nombre de votes et les votants de l'onglet de l'animateur se mettent à jour sans rechargement de la page

#### Scenario: Changement d'échelle après la clôture
- **GIVEN** le sprint choisi est clos avec au moins 3 votes et l'échelle vaut 5
- **WHEN** l'animateur passe l'échelle à 10
- **THEN** la moyenne et la répartition sont recalculées sur 10 à partir des mêmes votes

#### Scenario: Vote depuis un autre poste
- **GIVEN** l'animateur affiche les résultats du sprint en cours, ouvert, sur son poste
- **WHEN** un membre enregistre son ressenti depuis son propre poste
- **THEN** le nombre de votes et les votants de l'écran de l'animateur se mettent à jour sans rechargement de la page

#### Scenario: Clôture depuis un autre poste
- **GIVEN** l'animateur affiche les résultats du sprint en cours, ouvert avec 3 votes, sur deux postes
- **WHEN** il clôt le sprint depuis l'un des deux
- **THEN** l'autre poste affiche la moyenne, l'humeur et la répartition sans rechargement de la page
