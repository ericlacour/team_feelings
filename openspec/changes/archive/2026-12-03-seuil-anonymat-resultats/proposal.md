# Proposal

## Why

Avec un ou deux votes, le bloc « Résultats » révèle les notes individuelles à l'animateur : avec un seul votant, la moyenne est sa note ; avec deux, l'animateur qui a lui-même voté déduit la note de l'autre. Ce risque, accepté au moment du change `resultats-sprint-animateur`, doit être traité avant la migration vers l'application partagée, où les équipes seront réelles.

## What Changes

- Seuil d'anonymat fixé à **3 votes** pour un sprint, votes de l'animateur compris.
- Sous ce seuil, le bloc « Résultats » affiche le nombre de votes, les votants et un message indiquant combien de votes manquent (« Résultats visibles à partir de 3 votes : encore 2 votes à recueillir. »), mais ni moyenne, ni jauge, ni humeur, ni répartition, ni tendance.
- Sous ce seuil, ces valeurs ne sont pas non plus transmises à l'interface : la couche données ne les calcule pas pour l'affichage.
- La tendance n'est affichée que si le sprint précédent a lui aussi atteint le seuil (sa moyenne n'est pas connue autrement).
- La mention du nombre de notes converties reste affichée : elle ne révèle aucune note.
- Hors périmètre : seuil réglable par l'animateur, seuil appliqué à d'autres vues que les résultats.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
- `resultats-sprint` : ajout du seuil d'anonymat ; la moyenne, la répartition, la conversion (scénarios), la tendance et la mise à jour continue (scénario du vote de l'animateur) ne s'appliquent qu'à partir de 3 votes.

## Impact

- `web/store.js` : `getSprintResults` renvoie `average` et `distribution` à `null` et un indicateur de masquage sous le seuil ; la moyenne du sprint précédent vaut `null` s'il est sous le seuil.
- `web/app.js`, `web/index.html`, `web/style.css` : état « résultats masqués » du bloc.
- `tests/store.test.js`, `tests/e2e/parcours.mjs` : nouveaux cas ; les scénarios existants à 1 ou 2 votes sont complétés pour atteindre 3 votes.
- Migration Java : même règle côté webservice (`GET /teams/{name}/sprints/{label}/results`), seule garantie réelle une fois les données sur un serveur.
