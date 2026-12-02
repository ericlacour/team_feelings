# Proposal

## Why

L'équipe n'a aujourd'hui aucun outil pour recueillir son ressenti en fin de sprint. Une première version en page web statique permet de valider rapidement l'usage (échelle, rôle d'animateur, commentaire) avant d'investir dans la stack définitive : front Angular, webservice Java et base PostgreSQL.

## What Changes

- **Connexion par pseudo**, sans mot de passe. À la connexion, on saisit un nom d'équipe et on indique un rôle : membre ou animateur. Ce rôle est déclaratif.
- **Échelle paramétrable par équipe** : la note maximale X va de 3 à 10, avec 5 par défaut. Seul l'animateur peut la modifier.
- **Sprint** : l'animateur saisit le libellé du sprint, par exemple « Sprint 12 ».
- **Saisie du ressenti** : chaque membre donne une note de 1 à X pour le sprint. S'il saisit à nouveau, sa note précédente est remplacée.
- **Commentaire global** : l'animateur, et lui seul, saisit un commentaire pour le sprint.
- **Stockage local** dans le navigateur (`localStorage`), sans partage entre les postes. Tout l'accès aux données passe par un module unique, pensé pour être remplacé plus tard par l'API REST Java.
- **Hors périmètre** : l'affichage des résultats (moyenne, graphiques), l'export, la vraie gestion des utilisateurs et la persistance côté serveur.

## Capabilities

### New Capabilities
- `connexion` : identification par pseudo, choix de l'équipe et du rôle (membre ou animateur), déconnexion.
- `pilotage-sprint` : les actions réservées à l'animateur, à savoir l'échelle de l'équipe, le libellé du sprint et le commentaire global.
- `ressenti-sprint` : la saisie et la modification par un membre de sa note de ressenti pour le sprint en cours.

### Modified Capabilities
Aucune.

## Impact

- Nouveaux fichiers : `web/index.html`, `web/app.js`, `web/store.js`, `web/style.css`.
- Aucune dépendance externe : HTML et JavaScript natifs, sans outil de build.
- Le module `store.js` définit la forme des données et des opérations que reprendra le futur webservice Java.
