# Proposal

## Why

Les équipes suivaient déjà leur ressenti avant l'application, dans un fichier Excel qui donne la moyenne de chaque sprint passé. Sans cet historique, l'application repart de zéro : pas de tendance sur la durée, et l'équipe perd la mémoire de ses sprints précédents. L'historique doit être visible de toute l'équipe, membres compris, pour servir de support à la rétrospective.

**À implémenter après la migration vers Angular, Java et PostgreSQL.** Le prototype garde ses données dans le navigateur : un fichier importé par l'animateur resterait sur son poste et les membres ne le verraient jamais. Ce change sert de cahier des charges à la version migrée ; il ne modifie pas le prototype.

## What Changes

- **Import d'un fichier Excel** par l'animateur : deux colonnes, « sprint » et « note », le sprint le plus récent en haut. Les notes sont lues sur l'échelle actuelle de l'équipe et enregistrées avec cette échelle.
- **Import tout ou rien** : une seule ligne invalide (libellé vide ou trop long, note absente ou hors de l'échelle, libellé en double ou déjà utilisé par un sprint de l'application) fait refuser le fichier, avec la liste des lignes en cause.
- **Ré-import** : un nouvel import efface tout l'historique importé, puis le recrée à partir du fichier. Les sprints et les ressentis saisis dans l'application ne sont pas touchés.
- **Historique visible par toute l'équipe** : une vue « Historique », accessible aux membres comme à l'animateur, montre la moyenne de chaque sprint en courbe, des sprints importés aux sprints clos dans l'application, qui s'ajoutent à la suite à leur clôture. Un sprint clos avec moins de 3 votes y figure sans moyenne ; un sprint ouvert n'y figure pas.
- **Tendance** : le sprint importé le plus récent sert de sprint précédent au premier sprint de l'application.
- **Libellés uniques** : l'ouverture d'un sprint dont le libellé existe dans l'historique importé est refusée.
- **BREAKING** (règle d'anonymat) : les membres voient désormais la moyenne des sprints clos, dans l'historique seulement. La répartition, les votants et le bloc « Résultats » restent réservés à l'animateur.
- Hors périmètre : export Excel, modification d'une ligne de l'historique dans l'application, import de notes individuelles, import au format CSV, historique dans le prototype.

## Capabilities

### New Capabilities
- `historique-sprints` : import de l'historique des moyennes depuis un fichier Excel et vue « Historique » de l'équipe (sprints importés puis sprints clos).

### Modified Capabilities
- `resultats-sprint` : les membres voient la moyenne des sprints clos dans l'historique (exception à « Résultats réservés à l'animateur ») ; la tendance peut s'appuyer sur un sprint importé.
- `pilotage-sprint` : l'ouverture d'un sprint refuse un libellé présent dans l'historique importé.

## Impact

- Webservice Java : lecture du fichier `.xlsx`, routes d'import et de lecture de l'historique, nouvelle table PostgreSQL de l'historique importé, contrôle du libellé à l'ouverture d'un sprint, calcul de la tendance.
- Front Angular : vue « Historique » (courbe et tableau accessible), formulaire d'import réservé à l'animateur, lien vers la vue depuis l'en-tête de l'équipe.
- Prototype (`web/`) : aucun changement.
- Dépendance : une bibliothèque Java de lecture Excel, à aligner sur les projets `planning-poker` et `priorisation-epic` s'ils en utilisent déjà une.
