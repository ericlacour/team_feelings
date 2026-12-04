## Purpose

Garder l'application utilisable quand le webservice, hébergé sur une offre qui se met en veille, met du temps à répondre : la personne qui ouvre l'application sait qu'il faut attendre, puis peut réessayer, au lieu de voir une erreur.

## ADDED Requirements

### Requirement: Attente du réveil du service
À l'ouverture de l'application, quelle que soit la page, le système SHALL attendre que le webservice réponde avant d'afficher l'écran de connexion ou l'écran équipe, en affichant « Réveil du service… » et « Ça peut prendre jusqu'à 2 minutes. » si l'attente dépasse 1 seconde. Une erreur du webservice pendant l'attente MUST NOT être affichée telle quelle. Dès qu'il répond, le système SHALL afficher la page demandée, session conservée.

#### Scenario: Service déjà disponible
- **GIVEN** le webservice répond en moins d'une seconde
- **WHEN** Alice ouvre l'application
- **THEN** l'écran de connexion s'affiche sans que le message « Réveil du service… » n'apparaisse

#### Scenario: Service en veille
- **GIVEN** le webservice est en veille et met 50 secondes à répondre
- **WHEN** Alice ouvre l'application
- **THEN** elle voit « Réveil du service… » et « Ça peut prendre jusqu'à 2 minutes. »
- **AND** l'écran de connexion s'affiche dès que le webservice répond, sans rechargement de la page

#### Scenario: Rechargement de l'écran équipe pendant la veille
- **GIVEN** Alice est connectée à l'équipe « Licorne » et le webservice s'est mis en veille
- **WHEN** elle recharge la page
- **THEN** elle voit « Réveil du service… », puis l'écran de l'équipe « Licorne », sans avoir à se reconnecter

### Requirement: Service indisponible
Si le webservice ne répond toujours pas 3 minutes après l'ouverture, le système SHALL cesser d'attendre, afficher « Le service ne répond pas. » et proposer « Réessayer », qui relance une attente de 3 minutes.

#### Scenario: Aucune réponse au bout de 3 minutes
- **GIVEN** le webservice ne répond pas
- **WHEN** Alice attend 3 minutes après l'ouverture de l'application
- **THEN** elle voit « Le service ne répond pas. » et le bouton « Réessayer »
- **AND** le système n'interroge plus le webservice tant qu'elle n'a pas cliqué sur « Réessayer »

#### Scenario: Nouvel essai réussi
- **GIVEN** Alice voit « Le service ne répond pas. » et le webservice répond de nouveau
- **WHEN** elle clique sur « Réessayer »
- **THEN** la page demandée s'affiche
