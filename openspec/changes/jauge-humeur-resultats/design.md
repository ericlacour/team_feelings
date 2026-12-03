# Design

## Context

Voir `proposal.md` et la maquette « Bloc Résultats : deux propositions plus visuelles » (proposition A, tendance de la proposition B). Le bloc actuel mesure 157 px de haut ; à 1366 × 600, dans le cas le plus chargé, la colonne gauche dispose d'environ 85 px libres sous lui.

## Goals / Non-Goals

**Goals:**
- Lire l'humeur de l'équipe sans lire les chiffres (couleur, visage, mot), tout en gardant la moyenne exacte affichée.
- Montrer l'évolution par rapport au sprint précédent.
- Rester sans défilement à 1366 × 600 et sans dépendance (pas de bibliothèque de graphiques).

**Non-Goals:**
- Historique sur plus de deux sprints.

## Decisions

### D1 : Sprint précédent calculé dans `store.js`

`getSprintResults` renvoie `previous: { label, average } | null`. Le sprint précédent est celui qui suit le sprint consulté dans l'ordre de `listSprints` (ouverture la plus récente d'abord). Sa moyenne est calculée sur l'échelle actuelle (conversion linéaire existante) ; elle vaut `null` s'il n'a reçu aucun vote. Le tri de `listSprints` est extrait dans une fonction partagée.

- *Alternative écartée* : remonter jusqu'au dernier sprint ayant reçu des votes. Plus « utile », mais moins prévisible pour l'animateur, qui lit « sprint précédent » dans le sélecteur.

### D2 : Tendance

Écart = moyenne affichée du sprint consulté − moyenne affichée du précédent, chacune arrondie à une décimale avant la soustraction : l'animateur peut vérifier le calcul à l'œil (8,0 − 6,3 = +1,7 ; arrondir l'écart exact 8 − 6,25 donnerait +1,8). 0,0 → « = stable » ; positif → « ▲ +0,8 » (vert d'état) ; négatif → « ▼ −1,2 » (rouge d'état). Libellé accessible et infobulle : « par rapport à Sprint 1 (6,7) ». Pas de tendance s'il n'y a pas de sprint précédent ou s'il n'a aucun vote.

### D3 : Humeur et couleurs

Position `t = (moyenne − 1) / (X − 1)` de 0 à 1. Mot : < 0,2 « Sprint difficile », < 0,4 « Mitigé », < 0,6 « Correct », < 0,8 « Bonne humeur », sinon « Excellent ». Couleur : rampe rouge → orange → ambre → vert interpolée en teinte (TSL), pour éviter les tons olive d'un mélange RVB ; texte de la pastille dans la même teinte assombrie (lisible sur fond clair). Le vert et l'orange sont, dans la charte, réservés aux états : l'humeur est traitée comme un état. Le reste du bloc garde Violine, Cavalier et Blé.

### D4 : Jauge en SVG, chiffre en HTML

Demi-cercle SVG de X − 1 segments (piste pâle) ; les segments sont remplis à pleine couleur jusqu'à la moyenne, un curseur blanc la marque. La moyenne (« 7,5 »), « sur 10 » et le nombre de votes restent des éléments HTML posés au centre (`#resultats-moyenne`, `#resultats-sur`, `#resultats-votes`) : le texte est immédiatement juste pour les tests et les lecteurs d'écran ; seul le remplissage de l'arc s'anime (0,7 s), et seulement si la moyenne a changé.

### D5 : Jetons

Une liste `<ol>` de X notes, chaque note une pile de jetons ronds de la couleur de la note (au plus 5, sinon 4 jetons et « +n »), un tiret Blé pour une note sans vote, texte accessible « note 4 : 2 votes ». Les piles ne sont reconstruites (et animées) que si la répartition change.

### D6 : Mise en page

Carte en deux zones côte à côte : à gauche la jauge (≈ 170 × 96 px) puis la ligne humeur + tendance, et la mention de conversion ; à droite les jetons puis les votants. Sur téléphone, les zones passent l'une sous l'autre. Hauteur visée ≤ 215 px, vérifiée par le test e2e de non-défilement existant.

## Risks / Trade-offs

- [Hauteur : la carte gagne ≈ 55 px, marge faible à 1366 × 600] → mesurée par l'e2e dans le cas le plus chargé.
- [Couleurs d'état utilisées pour l'humeur] → écart assumé à la charte, à valider avec l'équipe design.
- [Animations] → coupées par `prefers-reduced-motion` (règle globale existante).
