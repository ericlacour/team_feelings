# Contrat d'échange front / webservice

Ce dossier est la **source de vérité** de tous les échanges entre le front Angular (`frontend/`) et le webservice Java (`backend/`). Aucun champ ne circule s'il n'est pas décrit ici. Le contrat ne fait qu'évoluer par ajout. Organisation et script de validation repris de `priorisation-epic`.

## Contenu

| Chemin                         | Rôle                                                                                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `openapi.yaml`                 | OpenAPI 3.2.0 : les endpoints REST et leurs erreurs `application/problem+json`.                                                                             |
| `asyncapi.yaml`                | AsyncAPI 3.1.0 : la mise à jour en temps réel d'une équipe par WebSocket. Il arrive avec le change de parité ; tant qu'il est absent, il n'est pas vérifié. |
| `schemas/`                     | Les charges utiles en JSON Schema 2020-12, chacune définie **une seule fois**, avec un `$id` égal au nom du fichier. Les documents y renvoient par `$ref`.  |
| `examples/<schéma>/<cas>.json` | Les exemples. Le nom du dossier désigne le schéma visé : `examples/health-response/up.json` est validé contre `schemas/health-response.json`.               |
| `scripts/validate.mjs`         | Le script de validation (voir ci-dessous).                                                                                                                  |
| `scripts/validate.test.mjs`    | Les tests du script : chacun fausse une copie du contrat et vérifie que l'erreur est détectée.                                                              |
| `redocly.yaml`                 | Les règles de lint d'`openapi.yaml`.                                                                                                                        |

## Valider le contrat

Avec Node.js ≥ 24.15 :

```bash
npm ci
npm run validate   # valide le contrat
npm test           # teste le validateur
npm run format:check
```

`npm run validate` vérifie que :

- `openapi.yaml` est valide selon OpenAPI 3.2 (Redocly) et, s'il existe, `asyncapi.yaml` selon AsyncAPI 3.1 ;
- la surface reste dans ce que les changes prévoient (`ALLOWED_OPERATIONS` et `MESSAGE_ACTIONS` dans `scripts/validate.mjs`) et contient `GET /api/health` ;
- chaque schéma a un `$id` égal à son nom de fichier et chaque schéma référencé par un document a au moins un exemple dans `examples/<schéma>/` ;
- chaque exemple est valide contre son schéma ;
- chaque réponse d'erreur REST nommée (`BadRequest`…) a un exemple `examples/problem/<nom-en-kebab>*.json`.

## Ajouter un message ou un endpoint

1. Ajouter l'opération à `ALLOWED_OPERATIONS` (ou le message à `MESSAGE_ACTIONS`) dans `scripts/validate.mjs`.
2. Écrire `schemas/<nom-en-kebab>.json` (`$id` égal au nom du fichier).
3. Ajouter au moins un exemple dans `examples/<nom-en-kebab>/`.
4. Référencer le schéma dans `openapi.yaml` ou `asyncapi.yaml`.
5. `npm run validate && npm test`.

## Opérations décrites

- `GET /api/health` (schéma `health-response`) : sonde de disponibilité du webservice.
