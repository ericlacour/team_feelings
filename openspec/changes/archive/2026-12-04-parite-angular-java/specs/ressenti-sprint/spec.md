## MODIFIED Requirements

### Requirement: Saisie impossible sur un sprint clos
Le système MUST NOT enregistrer de ressenti pour un sprint clos, y compris une saisie envoyée depuis un écran affiché avant la clôture, sur le même poste ou sur un autre. Lorsque le sprint en cours est clos, le système SHALL indiquer qu'il est clos, afficher à la personne connectée sa propre note en lecture seule si elle a voté, et MUST NOT proposer de sélecteur de note.

#### Scenario: Membre sur un sprint clos
- **GIVEN** Alice a noté le « Sprint 12 » à 4 sur 5 et l'animateur a clos le « Sprint 12 »
- **WHEN** Alice affiche la vue équipe
- **THEN** elle voit « Sprint 12 » indiqué comme clos, avec le message « Ce sprint est clos : les votes sont figés. »
- **AND** elle voit « Votre note : 4 sur 5. »
- **AND** aucune note ne peut être saisie

#### Scenario: Membre n'ayant pas voté
- **GIVEN** Bob n'a pas noté le « Sprint 12 », qui est clos
- **WHEN** Bob affiche la vue équipe
- **THEN** il voit que le sprint est clos et qu'il doit attendre l'ouverture du prochain sprint
- **AND** aucune note ne peut être saisie

#### Scenario: Vote envoyé après la clôture
- **GIVEN** Alice affiche la saisie du « Sprint 12 » dans un onglet
- **AND** l'animateur clôt le « Sprint 12 » depuis un autre onglet
- **WHEN** Alice valide une note avant que son écran ne soit mis à jour
- **THEN** l'enregistrement est refusé avec un message indiquant que le sprint est clos
- **AND** les ressentis du « Sprint 12 » sont inchangés

#### Scenario: Clôture vue depuis un autre onglet
- **GIVEN** Alice affiche la saisie du « Sprint 12 » dans un onglet
- **WHEN** l'animateur clôt le « Sprint 12 » depuis un autre onglet du même navigateur
- **THEN** l'écran d'Alice indique que le sprint est clos, sans rechargement de la page

#### Scenario: Clôture vue depuis un autre poste
- **GIVEN** Alice affiche la saisie du « Sprint 12 » sur son poste
- **WHEN** l'animateur clôt le « Sprint 12 » depuis son propre poste
- **THEN** l'écran d'Alice indique que le sprint est clos et ne propose plus de note, sans rechargement de la page
