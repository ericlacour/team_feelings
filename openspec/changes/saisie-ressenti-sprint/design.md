# Design

## Context

Le dépôt ne contient encore aucun code. Voir `proposal.md` (Why) pour la motivation et les specs `connexion`, `pilotage-sprint` et `ressenti-sprint` pour les exigences.

Contraintes :
- page web statique, HTML/CSS/JavaScript natifs, sans framework ni outil de build ;
- aucun serveur applicatif : la persistance se fait dans le navigateur (`localStorage`) ;
- la cible est la stack des projets `planning-poker` et `priorisation-epic` (front Angular, webservice Java, PostgreSQL). Le prototype doit faciliter cette migration.

## Goals / Non-Goals

**Goals:**
- Isoler tout l'accès aux données derrière une interface unique, remplaçable par des appels HTTP sans toucher à l'interface utilisateur.
- Tester automatiquement les règles métier (bornes de l'échelle, remplacement d'un ressenti, normalisation des noms) sans navigateur.

**Non-Goals:**
- Partager les données entre plusieurs postes (impossible sans serveur).
- Sécuriser le rôle d'animateur : il reste déclaratif (voir spec `connexion`).
- Gérer l'accessibilité au-delà des bonnes pratiques HTML de base (libellés, boutons natifs).

## Decisions

### D1 : Modules ES natifs, servis par un serveur HTTP local

Les fichiers sont dans `web/` et chargés via `<script type="module">`. La page se lance avec un serveur statique (`python3 -m http.server` depuis `web/`).

- *Alternative écartée* : des scripts classiques avec des variables globales, ouvrables par double-clic (`file://`). C'est plus simple à lancer, mais sans import et non testable avec Node. Les modules ES préfigurent aussi le découpage en services d'Angular.

### D2 : `store.js`, une façade asynchrone qui préfigure l'API REST

Toutes les opérations renvoient des `Promise`, comme le feront les futurs appels HTTP :

| Opération `store.js` | Future route REST (indicative) |
|---|---|
| `joinTeam(name)` → équipe (créée si absente) | `PUT /teams/{name}` |
| `setScale(team, max)` | `PATCH /teams/{name}` |
| `openSprint(team, label)` | `PUT /teams/{name}/sprints/{label}` |
| `setComment(team, sprint, text)` | `PATCH /teams/{name}/sprints/{label}` |
| `saveFeeling(team, sprint, pseudo, note)` | `PUT /teams/{name}/sprints/{label}/feelings/{pseudo}` |
| `getTeamState(team, pseudo)` → échelle, sprint en cours, commentaire, ressenti du pseudo | `GET /teams/{name}?pseudo=…` |

Le stockage est injecté (`createStore(storage)`) : `localStorage` dans le navigateur, un objet en mémoire dans les tests. Les règles métier (bornes 3..10, note entre 1 et l'échelle, libellé non vide) sont vérifiées dans `store.js`, comme le fera le webservice. Les erreurs sont levées avec un message en français, affiché tel quel par l'interface.

- *Alternative écartée* : appeler `localStorage` directement depuis l'interface. C'est plus court, mais il faudrait tout réécrire à la migration.

### D3 : Modèle de données

Une clé `localStorage` `team_feelings.v1` contient un document JSON. La clé `team_feelings.session` contient la session (pseudo, équipe, rôle).

```
teams: {
  "<nom normalisé>": {
    name, scale, currentSprint: "<libellé normalisé>" | null,
    sprints: {
      "<libellé normalisé>": {
        label, comment,
        feelings: { "<pseudo normalisé>": { pseudo, note, scale, updatedAt } }
      }
    }
  }
}
```

- La normalisation (`trim` puis minuscules) sert de clé, et le libellé saisi la première fois est conservé pour l'affichage. Cela répond aux exigences sur la casse des specs.
- `scale` est recopiée dans chaque ressenti au moment de la saisie (exigence « Conservation des ressentis lors d'un changement d'échelle »).
- Ce modèle se traduit directement en tables `team`, `sprint` et `feeling` pour PostgreSQL.
- Le suffixe `v1` permettra une migration du format si nécessaire.

### D4 : Interface sur une seule page

`index.html` contient deux vues : connexion et équipe. `app.js` affiche l'une ou l'autre selon la session. Dans la vue équipe, le bloc « Pilotage » (échelle, sprint, commentaire) n'est affiché que pour l'animateur, et le bloc « Mon ressenti » est affiché pour tous les rôles. La note se choisit avec un groupe de boutons radio 1..X, généré à partir de l'échelle.

### D5 : Tests

- `node --test` (Node ≥ 18, sans dépendance) sur `store.js`, avec un stockage en mémoire. Ces tests couvrent les scénarios des specs qui portent sur les données.
- Les scénarios d'interface (visibilité selon le rôle, messages) sont vérifiés manuellement dans le navigateur, avec une checklist reprise dans `tasks.md`.

### D6 : Charte graphique

L'interface reprend la charte de la page d'accueil de référence fournie par l'utilisateur (capture d'écran). Les couleurs ont été relevées par échantillonnage des pixels de la capture ; ce sont donc des valeurs approchées, à remplacer par les valeurs exactes du thème si on les obtient (par exemple depuis le code source Angular). Seuls les couleurs, la typographie et les formes sont repris : ni logo, ni nom de produit, ni illustrations.

Tout est centralisé sous forme de variables CSS dans `:root` (`style.css`), pour être repris tel quel dans le thème Angular :

| Variable | Valeur | Usage relevé sur la capture |
|---|---|---|
| `--couleur-bordeaux` | `#511326` | titres, texte fort, logo |
| `--couleur-bordeaux-fonce` | `#450e21` | bas du dégradé des bandeaux |
| `--couleur-bordeaux-vif` | `#710827` | haut du dégradé des bandeaux, barre latérale |
| `--couleur-rouge` | `#f42b2d` | bouton principal, icônes actives |
| `--couleur-rouge-texte` | `#c3192c` | mise en valeur dans les titres |
| `--couleur-fond` | `#f7f3eb` | fond de page (crème) |
| `--couleur-surface` | `#ffffff` | champs, puces, cartes claires |
| `--couleur-bordure` | `#f0ebe4` | bordure des puces et champs |
| `--couleur-rose-pale` | `#f8e3ea` | fond des pastilles d'icône |
| `--couleur-saumon` | `#f9bdb6` | accent décoratif |
| `--couleur-beige` | `#ecd9cb` | accent décoratif |
| `--couleur-texte-doux` | `#625b59` | texte secondaire, placeholders |
| `--couleur-texte-inverse` | `#fadee0` | texte secondaire sur fond bordeaux |

Formes et composants :
- **Bouton principal** : fond `--couleur-rouge`, texte bordeaux foncé en gras, forme pilule (`border-radius: 999px`), padding généreux (environ 12px × 32px).
- **Bouton secondaire / puce** : fond blanc, bordure fine `--couleur-bordure`, texte bordeaux en gras, forme pilule.
- **Champ de saisie** : fond blanc, forme pilule, ombre très légère.
- **Bandeau / carte mise en avant** : dégradé bordeaux (`--couleur-bordeaux-vif` → `--couleur-bordeaux-fonce`), grands coins arrondis (environ 32px), texte blanc, pastille d'icône rouge carrée arrondie.
- **Sélecteur à onglets** (utilisé pour le choix de la note) : conteneur pilule semi-transparent sur fond bordeaux, option active sur fond blanc.

Typographie : police sans-serif géométrique, titres très gras (800) en bordeaux. La police exacte ne peut pas être identifiée à partir d'une capture ; on utilise **Inter** (Google Fonts), visuellement très proche, avec repli `system-ui, sans-serif` si la police ne se charge pas.

- *Alternative écartée* : la police système seule. Elle évite toute ressource externe, mais le rendu s'éloigne de la charte. Le lien Google Fonts est la seule ressource externe de la page et la page reste utilisable sans lui.

## Risks / Trade-offs

- [Données limitées au navigateur : chaque poste a ses propres données] → Le prototype s'utilise sur un poste partagé ou en démonstration. Cette limite est indiquée dans l'interface et dans le README, et elle disparaît avec le webservice.
- [Rôle animateur déclaratif : n'importe qui peut modifier l'échelle ou le commentaire] → C'est accepté à ce stade (pas de gestion des utilisateurs). À traiter avec une vraie authentification lors de la migration.
- [Effacement des données du navigateur = perte des données] → C'est accepté pour un prototype. L'export est hors périmètre.
- [Couleurs et police approchées depuis une capture d'écran] → Toutes les valeurs sont des variables CSS dans un seul bloc `:root` : les corriger ne touche qu'un endroit.
- [Modules ES non chargés en `file://`] → La commande de lancement est documentée dans le README.

## Migration Plan

1. Recréer l'interface en composants Angular, en reprenant les scénarios des specs comme tests.
2. Implémenter un service Angular qui expose la même interface que `store.js`, par appels HTTP.
3. Implémenter le webservice Java selon les routes du tableau D2, avec le modèle D3 dans PostgreSQL, en suivant les conventions des projets `planning-poker` et `priorisation-epic`.

Le prototype statique reste disponible jusqu'à la bascule. Il n'y a pas de reprise de données prévue, car les données sont locales.
