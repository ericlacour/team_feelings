# Proposal

## Why

Le prototype utilise une charte approchée, relevée sur une capture d'écran (voir l'archive `2026-12-02-saisie-ressenti-sprint`, design D6). La charte officielle du portail OVIA est désormais disponible (`docs/charte-graphique-ovia.md`, relevée depuis le code du front) : les écrans doivent en reprendre exactement les couleurs, la police et les formes.

## What Changes

- Remplacement des couleurs approchées par la palette OVIA : Violine, Cavalier, Point, Sable, Blé, Page, ainsi que les textes, fonds teintés et couleurs d'état.
- Remplacement de la police Inter (Google Fonts) par **Aptos**, avec secours Arial : plus aucune police web chargée, donc plus aucune ressource externe.
- Alignement des formes : rayons (14 px de base), champs crème bordés de Blé, focus Cavalier, ombres teintées Violine, sélecteur à onglets avec onglet actif Violine, filet dégradé signature en haut de page.
- Rôles des couleurs : les boutons principaux passent en Cavalier ; Point est réservé aux erreurs et alertes.
- Animations courtes (soulèvement au survol), coupées si l'utilisateur demande de réduire les mouvements.
- Aucun changement de comportement : textes, règles et parcours sont inchangés.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
Aucune : changement purement visuel (`skip_specs: true`).

## Impact

- `web/style.css` : réécriture des jetons et des styles des composants.
- `web/index.html` : suppression du chargement de Google Fonts.
- `README.md` : référence à la charte ; `docs/charte-graphique-ovia.md` : charte versionnée dans le dépôt.
