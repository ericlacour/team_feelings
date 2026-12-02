# Design

## Context

Voir `proposal.md` (Why). Aujourd'hui, la vue équipe empile, sur une colonne de 880 px de large, l'en-tête, le bloc Pilotage (environ 420 px de haut) puis la carte du sprint en cours. Sur un ordinateur portable, la saisie du ressenti de l'animateur sort de l'écran.

## Goals / Non-Goals

**Goals:**
- Sprint en cours et saisie du ressenti visibles sans défilement aux tailles fixées par la spec `ressenti-sprint`.
- Limites de longueur appliquées à la fois dans le champ et dans `store.js`.

**Non-Goals:**
- Écrans de moins de 650 px de haut utile sur ordinateur : un défilement y reste possible.
- Tronquer les libellés ou commentaires déjà enregistrés avec plus de caractères : ce sont des données de prototype, locales au navigateur.

## Decisions

### D1 : Limites dans le champ et dans la couche données

`store.js` exporte `SPRINT_LABEL_MAX = 30` et `COMMENT_MAX = 200` et refuse les textes plus longs, après suppression des espaces de début et de fin, avec un message en français. `app.js` reporte ces valeurs dans les attributs `maxlength` des champs, pour qu'une seule source fixe les limites. Le futur webservice Java reprendra les mêmes contrôles, et PostgreSQL les mêmes tailles (`varchar(30)`, `varchar(200)`).

- *Alternative écartée* : `maxlength` seul. Ce serait suffisant à l'écran, mais l'API ne serait pas protégée lors de la migration.

### D2 : Compteur de caractères du commentaire

Un texte discret sous la zone (« 50 caractères restants »), mis à jour à chaque frappe et annoncé aux lecteurs d'écran (`aria-live="polite"`, relié au champ par `aria-describedby`). La zone affiche 4 lignes, ce qui montre un commentaire de 200 caractères en entier dans la colonne Pilotage.

### D3 : Mise en page en deux colonnes, sprint en premier

Dans le HTML, la carte « Sprint en cours » passe **avant** le bloc Pilotage : c'est l'ordre sur téléphone et l'ordre de lecture au clavier.

À partir de 960 px de large, la vue équipe devient une grille de deux colonnes : la carte du sprint à gauche (environ 3/5) et le bloc Pilotage à droite (environ 2/5). La largeur maximale de la page passe de 880 à 1120 px. Dans la colonne Pilotage, chaque réglage est empilé : libellé, puis champ et bouton sur une ligne. Les champs prennent la largeur de la colonne, ce qui rend inutile le très long champ « Ouvrir un sprint ».

Pour gagner de la hauteur, l'en-tête de la vue équipe et les marges sont resserrés (padding de page de 40 à 24 px, padding des cartes de 28 à 24 px).

- *Alternative écartée* : garder une seule colonne et placer le sprint en premier. Le sprint serait visible, mais l'animateur devrait défiler pour piloter, ce qui revient à déplacer le problème.
- *Alternative écartée* : un bloc Pilotage repliable. Cela ajoute un clic à chaque fin de sprint.

### D4 : Test de non-défilement

Le parcours e2e vérifie la position des éléments (`getBoundingClientRect().bottom <= window.innerHeight`) aux tailles de la spec, avec une échelle de 10 et un commentaire de 200 caractères (le cas le plus haut).

## Risks / Trade-offs

- [Un message de confirmation ou d'erreur ajoute une ligne dans la carte du sprint] → L'espace prévu tient compte d'un message ; le test e2e mesure aussi la hauteur après une validation.
- [Écran d'ordinateur plus petit que 1366 × 650 ou zoom navigateur élevé] → Un défilement redevient possible ; c'est accepté (Non-Goals).
