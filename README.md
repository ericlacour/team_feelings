# team_feelings
Ressenti de l'équipe après un sprint

## Prototype web (page statique)

En fin de sprint, chaque personne de l'équipe se connecte avec un pseudo et note son ressenti sur une échelle de 1 à X. L'animateur règle X (de 3 à 10) pour l'équipe, ouvre le sprint par son libellé et rédige un commentaire global. Pendant le sprint, l'animateur voit le nombre de votes et qui a voté ; quand il clôt le sprint, les votes se figent et les résultats s'affichent (moyenne en jauge, humeur, tendance, répartition). Pour préserver l'anonymat, aucun résultat chiffré n'apparaît avant la clôture, ni pour un sprint clos avec moins de 3 votes. Ouvrir un nouveau sprint clôt le précédent ; un sprint clos ne peut pas être rouvert.

**Lancer l'application** (les modules JavaScript ne se chargent pas en ouvrant le fichier par double-clic) :

```bash
python3 -m http.server 8000 -d web
```

Sous Windows, utiliser `py` à la place de `python3` :

```bash
py -m http.server 8000 -d web
```

puis ouvrir http://localhost:8000. Sans Python, `npx serve web -l 8000` fonctionne aussi.

**Lancer les tests** de la couche données (Node 18 ou plus, aucune dépendance à installer) :

```bash
npm test
```

**Lancer le parcours complet dans un navigateur** (Playwright, 89 vérifications des scénarios d'interface). Préparation, une seule fois :

```bash
npm install
```

```bash
npx playwright install chromium
```

Puis :

```bash
npm run test:e2e
```

Si le Chromium installé ne correspond pas à la version attendue par Playwright (par exemple en session Claude Code dans le cloud), indiquer son chemin dans `CHROMIUM_PATH` :

```bash
CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e
```

**Valider les specs OpenSpec** (OpenSpec est une dépendance de développement, installée par `npm install`) :

```bash
npm run spec
```

> ⚠️ Prototype : les données sont enregistrées uniquement dans le navigateur (`localStorage`). Elles ne sont pas partagées entre postes et disparaissent si on efface les données du site. La persistance partagée arrivera avec la stack Angular / Java / PostgreSQL (voir `openspec/changes/saisie-ressenti-sprint/design.md`).

> Si la page reste vide ou affiche « La page n'a pas pu se charger » après une mise à jour, forcer le rechargement avec **Ctrl + F5** : le navigateur avait gardé d'anciens fichiers en cache. Pour les développeurs : augmenter le numéro `?v=` dans `web/index.html` et dans l'import de `web/app.js` à chaque livraison.

**Intégration continue** (`.github/workflows/ci.yml`) : à chaque pull request et à chaque push sur `main`, GitHub vérifie les specs OpenSpec (`openspec`), les tests de la couche données (`store`) et le parcours navigateur (`e2e`). Dependabot (`.github/dependabot.yml`) propose chaque mois les mises à jour groupées des dépendances et des actions.

Charte graphique : [`docs/charte-graphique-ovia.md`](docs/charte-graphique-ovia.md) (couleurs OVIA, police Aptos), appliquée dans `web/style.css`.

Structure : `web/store.js` (données, seul module à remplacer lors de la migration), `web/app.js` (interface), `web/style.css` (charte graphique, variables CSS), `tests/` (tests `node --test` de la couche données, et `tests/e2e/` pour le parcours navigateur).

## Développement avec OpenSpec

Ce dépôt utilise [OpenSpec](https://github.com/Fission-AI/OpenSpec) (développement piloté par les specs), intégré à Claude Code. Les artefacts sont rédigés en français (voir `openspec/config.yaml`).

Workflow (skills Claude Code, dans `.agents/skills/`, liés depuis `.claude/skills/`) :

0. `/openspec-onboard` *(optionnel)* — tutoriel guidé : un cycle complet commenté sur le code du projet
1. `/openspec-explore` *(optionnel)* — explorer une idée avant de s'engager
2. `/openspec-propose "mon idée"` — créer un changement : proposition, design, tâches et deltas de specs dans `openspec/changes/<nom>/`
3. `/openspec-update-change` — ajuster le changement si besoin
4. `/openspec-apply-change` — implémenter les tâches
5. `/openspec-verify-change` — vérifier que l'implémentation correspond aux specs, au design et aux tâches
6. `/openspec-archive-change` — archiver le changement terminé et fusionner ses specs dans `openspec/specs/`

Installation de la CLI : `npm install -g @fission-ai/openspec@latest` (commandes utiles : `openspec list`, `openspec show`, `openspec validate`).
