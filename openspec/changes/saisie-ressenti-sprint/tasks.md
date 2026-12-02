# Tasks

## 1. Mise en place

- [ ] 1.1 Créer `web/` avec `index.html` (vues connexion et équipe vides), `style.css`, `app.js`, `store.js`, et un `package.json` minimal (`"type": "module"`, script `test` = `node --test`) — vérif : `python3 -m http.server -d web` affiche la page sans erreur console
- [ ] 1.2 Poser la charte graphique dans `style.css` (design D6) : variables CSS de `:root`, police Inter avec repli, styles de base (fond crème, titres bordeaux), bouton principal, bouton secondaire, champ pilule, bandeau dégradé — vérif : la page vide affiche le fond crème et la police Inter ; une page de démonstration des composants n'est pas requise, la vérification se fait sur les vues des groupes 3 à 5

## 2. Couche données (`store.js`)

- [ ] 2.1 Implémenter `createStore(storage)`, la normalisation des noms et `joinTeam` (création implicite avec une échelle de 5, insensible à la casse) — vérif : les tests `node --test` connexion/équipe passent
- [ ] 2.2 Implémenter `setScale` (bornes 3..10) et `openSprint` (libellé obligatoire, réouverture d'un libellé existant) — vérif : les tests correspondants passent
- [ ] 2.3 Implémenter `setComment` et `saveFeeling` (note de 1 à l'échelle, remplacement par pseudo, échelle recopiée dans le ressenti, refus sans sprint) — vérif : les tests correspondants passent, dont « 4 sur 5 reste 4 sur 5 après passage à 10 »
- [ ] 2.4 Implémenter `getTeamState(team, pseudo)`, qui n'expose que le ressenti du pseudo demandé — vérif : le test « la note de Bob n'est pas visible par Alice » passe

## 3. Connexion (UI)

- [ ] 3.1 Formulaire pseudo + équipe + case « Je suis l'animateur », avec messages d'erreur pour les champs vides, aux couleurs de la charte (champs pilule, bouton principal rouge) — vérif : les scénarios de la spec `connexion` sont constatés dans le navigateur
- [ ] 3.2 Session persistée (`team_feelings.session`), restaurée au rechargement, et bouton « Se déconnecter » — vérif : recharger conserve la session ; la déconnexion ramène au formulaire et conserve les données

## 4. Pilotage animateur (UI)

- [ ] 4.1 Bloc « Pilotage », visible seulement pour l'animateur et présenté en bandeau bordeaux : réglage de l'échelle avec message hors bornes — vérif : scénarios « échelle » de la spec `pilotage-sprint`
- [ ] 4.2 Ouverture d'un sprint par son libellé et affichage du sprint en cours — vérif : scénarios « ouverture de sprint »
- [ ] 4.3 Commentaire global : modifiable par l'animateur, en lecture seule pour les membres, indisponible sans sprint — vérif : scénarios « commentaire »

## 5. Ressenti (UI)

- [ ] 5.1 Sélecteur de note 1..X généré depuis l'échelle (style sélecteur à onglets de la charte), validation, confirmation, note actuelle affichée, message « aucun sprint ouvert » — vérif : scénarios de la spec `ressenti-sprint`, pour un membre et pour l'animateur

## 6. Documentation et vérification d'ensemble

- [ ] 6.1 README : lancement (`python3 -m http.server -d web`), tests (`npm test`), limite « données locales au navigateur » — vérif : les commandes documentées fonctionnent telles quelles
- [ ] 6.2 Parcours complet dans le navigateur : l'animateur crée l'équipe, règle l'échelle à 7, ouvre « Sprint 1 », commente et note ; un membre se connecte, note puis corrige sa note ; l'animateur passe l'échelle à 10 — vérif : toutes les valeurs attendues s'affichent, aucune erreur console, et une capture d'écran montre la charte appliquée (fond crème, titres bordeaux, boutons pilule rouges)

## Workflow follow-up

- Lancer `/openspec-verify-change` pour contrôler l'implémentation par rapport aux specs.
- Archiver le change avec `/openspec-archive-change`.
