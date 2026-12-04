# Proposal

## Why

Le seuil d'anonymat (change `seuil-anonymat-resultats`) laisse une faille connue : les résultats se mettent à jour à chaque vote, donc l'animateur qui voit la répartition passer de N à N + 1 votes, et le nouveau votant apparaître, connaît la note de ce votant. Par ailleurs, rien ne termine un sprint : tant que l'animateur n'en ouvre pas un autre, un membre peut encore voter, même après la rétrospective.

La clôture du sprint règle les deux problèmes : l'animateur clôt le sprint, les votes se figent, puis les résultats s'affichent. Comme aucun résultat chiffré n'est visible avant la clôture et que rien ne bouge après, il n'existe plus deux affichages à comparer.

## What Changes

- **Clôture du sprint** : l'animateur clôt le sprint en cours depuis le bloc Pilotage (bouton « Clore le sprint »), après une confirmation qui rappelle que l'action est définitive et, sous 3 votes, que les résultats ne seront jamais affichés.
- **Votes figés** : un sprint clos n'accepte plus aucun ressenti, ni depuis l'écran ni depuis un onglet resté ouvert (refus dans la couche données). Le membre voit « Ce sprint est clos » et sa propre note, en lecture seule.
- **Résultats à la clôture** : tant que le sprint est ouvert, le bloc « Résultats » n'affiche que le nombre de votes, les votants et la mention de conversion. La moyenne, l'humeur, la jauge, la répartition et la tendance ne s'affichent, et ne sont transmises à l'interface, qu'une fois le sprint clos et le seuil de 3 votes atteint.
- **Ouverture d'un nouveau sprint** : elle clôt automatiquement le sprint en cours s'il est encore ouvert.
- **BREAKING** **Pas de réouverture** : ouvrir un sprint avec le libellé d'un sprint existant est refusé (aujourd'hui, ce sprint redevient le sprint en cours avec ses ressentis). Seule exception : le libellé du sprint en cours encore ouvert, qui ne change rien.
- **Commentaire global** : il reste modifiable après la clôture, pour la synthèse de la rétro.
- **Données existantes** : tout sprint autre que le sprint en cours est considéré comme clos ; le sprint en cours reste ouvert.
- Hors périmètre : annuler une clôture, clôture automatique à une date, résultats visibles par les membres.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
- `pilotage-sprint` : nouvelle exigence de clôture du sprint ; l'ouverture d'un sprint clôt le précédent et refuse un libellé existant ; le commentaire reste modifiable sur un sprint clos.
- `ressenti-sprint` : saisie refusée sur un sprint clos, affichage de l'état « clos » au membre.
- `resultats-sprint` : résultats chiffrés réservés aux sprints clos ; le seuil d'anonymat s'applique à la clôture ; la mise à jour continue ne porte plus que sur le nombre de votes et les votants.

## Impact

- `web/store.js` : nouvelle opération `closeSprint`, état `closed` des sprints (`closedAt`), règles de `openSprint` et `saveFeeling`, masquage des agrégats d'un sprint ouvert dans `getSprintResults`, champ `closed` dans `listSprints` et `getTeamState`.
- `web/app.js`, `web/index.html`, `web/style.css` : bouton « Clore le sprint » et confirmation, état « sprint clos » du bloc de saisie, état « sprint en cours » du bloc Résultats.
- `tests/store.test.js`, `tests/e2e/parcours.mjs` : nouveaux cas ; le parcours clôt les sprints avant de vérifier leurs résultats ; le test de réouverture d'un libellé existant est inversé.
- README et captures `docs/captures/`.
- Migration Java : endpoint de clôture, refus des ressentis sur un sprint clos, résultats chiffrés seulement pour un sprint clos (`GET /teams/{name}/sprints/{label}/results`).
