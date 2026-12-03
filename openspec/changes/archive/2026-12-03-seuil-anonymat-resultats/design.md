# Design

## Context

Voir `proposal.md` (Why) et le delta de la spec `resultats-sprint`. État actuel observé :
- `web/store.js` : `getSprintResults` s'appuie sur `computeResults(sprint, scale)`, qui renvoie toujours `average` et `distribution` dès qu'il y a au moins un vote ; `previous.average` est calculé de la même façon.
- `web/app.js` : `renderResults` affiche soit l'état vide (`#resultats-vide`, « Aucun vote enregistré pour ce sprint. »), soit le contenu complet (`#resultats-contenu` : jauge, humeur, tendance, jetons, votants). La tendance est déjà masquée quand `previous.average` vaut `null`.
- `tests/e2e/parcours.mjs` : « Sprint 1 » n'a que 2 votes (Alice 3 sur 7, Carole 6 sur 7) et « Sprint 2 » est vérifié à 1 puis 2 votes avant d'atteindre 6 votes. Ces vérifications portent aujourd'hui sur des moyennes qui seront masquées.

## Goals / Non-Goals

**Goals:**
- Que les agrégats sous le seuil ne quittent jamais la couche données, comme l'association pseudo → note aujourd'hui.
- Un état « en attente » clair pour l'animateur : combien de votes, qui a voté, combien il en manque.

**Non-Goals:**
- Empêcher la déduction d'un vote par différence entre deux affichages successifs (voir Risks).
- Seuil réglable.

## Decisions

### D1 : Seuil appliqué dans `store.js`

Constante exportée `ANONYMITY_MIN = 3`. `computeResults` applique le seuil : sous 3 votes, `average` et `distribution` valent `null` et l'objet porte `masked: true` et `missing` (votes manquants). `votes`, `voters`, `convertedCount` et `scale` restent renvoyés. Comme `previous.average` passe par la même fonction, il vaut `null` pour un sprint précédent sous le seuil, et l'interface n'affiche alors aucune tendance sans code supplémentaire.

| Votes | `average` | `distribution` | `masked` | `missing` |
|---|---|---|---|---|
| 0 | `null` | `null` | `true` | 3 |
| 1 ou 2 | `null` | `null` | `true` | 2 ou 1 |
| ≥ 3 | nombre | tableau | `false` | 0 |

- *Alternative écartée* : masquer dans `app.js` seulement. Plus simple, mais la moyenne et la répartition arriveraient dans l'interface, ce que la spec interdit (« ni transmises »). Le webservice Java appliquera la même règle.
- La répartition à 0 vote devient `null` au lieu d'un tableau de zéros : l'interface n'en avait pas l'usage (état vide).

### D2 : État « en attente » dans le bloc Résultats

Trois états exclusifs dans `renderResults` :
1. 0 vote : `#resultats-vide`, texte inchangé.
2. 1 ou 2 votes : nouveau bloc `#resultats-attente` avec le message « Résultats visibles à partir de 3 votes : encore N vote(s) à recueillir. », la liste des votants (même règle « et N autres ») et la mention de conversion le cas échéant. Jauge, humeur, tendance et jetons sont masqués.
3. ≥ 3 votes : `#resultats-contenu`, inchangé.

Le texte des votants est produit par une fonction partagée entre les états 2 et 3. Le bloc d'attente est plus bas que le contenu complet : aucun risque pour l'exigence de non-défilement.

### D3 : Animation au passage du seuil

En état masqué, `lastGauge` et `lastDistribution` sont remis à zéro : au troisième vote, la jauge se remplit depuis 1 et les jetons tombent, ce qui signale visuellement que les résultats viennent d'apparaître.

### D4 : Données du parcours e2e

Pour garder des vérifications chiffrées sur la conversion et la tendance, le parcours ajoute un troisième vote à « Sprint 1 » (sur l'échelle 7). Les vérifications de « Sprint 2 » à 1 et 2 votes deviennent des vérifications de l'état en attente (message, votants, absence de jauge), puis le parcours vérifie l'apparition des résultats au troisième vote. Les valeurs attendues (moyenne de « Sprint 1 », tendance) sont recalculées en conséquence.

## Risks / Trade-offs

- [Déduction par différence : comme les résultats se mettent à jour à chaque vote, l'animateur qui voit la répartition passer de N à N + 1 votes, et le nouveau votant apparaître, connaît la note de ce votant] → Non traité ici : c'est une limite du choix « résultats toujours à jour » (spec existante). Une piste pour un change ultérieur : n'afficher les résultats qu'à la clôture du sprint, ou après un délai. À trancher avec l'utilisateur.
- [Avec exactement 3 votes dont le sien, l'animateur connaît la somme des deux autres notes] → Accepté : il ne peut pas les attribuer individuellement.
- [Équipes de 1 ou 2 personnes : elles ne voient jamais leurs résultats] → Accepté, cohérent avec l'objectif ; le message l'explique.

## Migration Plan

Aucune donnée à migrer : le seuil s'applique au calcul. Retour arrière : remettre `ANONYMITY_MIN` à 1.
