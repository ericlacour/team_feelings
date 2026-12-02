# Design

## Context

Voir `proposal.md` (Why). La référence est `docs/charte-graphique-ovia.md`. Toutes les valeurs graphiques sont déjà centralisées dans les variables CSS de `:root` de `web/style.css` (décision D6 du change archivé `2026-12-02-saisie-ressenti-sprint`). Ce change remplace D6.

## Goals / Non-Goals

**Goals:**
- Reprendre les valeurs exactes de la charte, sous les noms OVIA, pour qu'elles se transposent directement dans le thème Angular.
- Garder un contraste lisible (WCAG AA) pour tous les textes.

**Non-Goals:**
- Logo OVIA, robot, menu latéral et bandeau collant du portail : l'outil n'a qu'une page et pas de navigation.
- Thème sombre : il n'est pas adapté à la charte, côté portail non plus.

## Decisions

### D1 : Jetons aux noms de la charte

`:root` expose les couleurs sous leur nom OVIA (`--violine`, `--cavalier`, `--point`, `--sable`, `--ble`, `--page`), puis des jetons de rôle calqués sur ceux du portail (`--primary`, `--border`, `--input`, `--background`, `--foreground`, `--muted-foreground`, `--primary-soft`, `--danger`, `--danger-soft`, `--success`, `--radius`). Les composants n'utilisent que les jetons de rôle.

- *Alternative écartée* : garder les noms français du prototype (`--couleur-bordeaux`…). Ils sont cohérents en interne, mais il faudrait une table de correspondance pour la migration Angular.

### D2 : Rôles des couleurs

| Élément du prototype | Charte |
|---|---|
| Fond de page | Page `#F7F2EA`, avec le filet dégradé de 3 px en haut de page (Violine → Cavalier → Point) |
| Titres, nom d'équipe, titre du sprint | Violine, gras 700 |
| Texte courant / secondaire | `#000000` / `#555555` |
| Rubrique « Sprint en cours » | 11 px, gras, majuscules, interlettrage 0.12em, Cavalier, précédée d'un point Point |
| Bouton principal | fond Cavalier, texte `#F3E9DC` (texte sur fond Cavalier), soulevé de 2 px au survol |
| Bouton secondaire | fond blanc, bordure Blé, texte Cavalier ; bordure Sable au survol |
| Champs | fond crème `#FBF8F4`, bordure Blé ; au focus : bordure Cavalier et halo `0 0 0 4px rgba(255, 40, 34, 0.16)` |
| Bandeau Pilotage | dégradé du menu latéral (`#5C1631` → `#511227` → `#3D0C1E`), focus en Sable ; le bouton principal s'y inverse (fond Page, texte Cavalier), car un bouton Point n'atteint que 3,8:1 de contraste |
| Sélecteur de note | barre d'onglets blanche bordée de Blé (ombre `0 4px 14px rgba(81,18,39,.07)`), onglet actif Violine avec texte blanc (ombre `0 6px 16px rgba(81,18,39,.28)`) |
| Puce de rôle, note actuelle | rose pâle `#F8E1E8`, texte Cavalier |
| Commentaire de l'animateur | fond crème, liseré Cavalier |
| Message de succès | pastille vert pâle avec un point vert `#2E9E5B` (pastille « enregistré ») ; texte teinté `#4A3A3F`, car le vert seul n'offre que 3,4:1 sur blanc |
| Message d'erreur | pastille rouge pâle `#FFE9E8`, marqueur Point ; texte en Cavalier, car Point seul n'offre que 3,6:1 de contraste sur blanc |
| Cartes | blanc, bordure Blé, rayon 14 px ; bandeau en rayon 2xl (22 px) |

### D3 : Typographie Aptos, sans police web

`font-family: Aptos, "Aptos Display", Arial, Helvetica, sans-serif`. Le lien Google Fonts est retiré : la page n'a plus aucune ressource externe. Les tailles suivent la charte : texte courant 14 px, libellés 12 px, titre de page 22 px, gras 700. Le grand titre de l'écran de connexion garde une taille d'accroche, comme la page d'accueil du portail.

- *Conséquence* : sur un poste sans Aptos (Mac, Linux, Windows 10 sans Microsoft 365), la page s'affiche en Arial. C'est le comportement prévu par la charte.

### D4 : Mouvement

Transitions de 0,18 s (`ease`), boutons soulevés de 2 px au survol. Tout est désactivé sous `prefers-reduced-motion: reduce`.

## Risks / Trade-offs

- [Le rendu Aptos ne peut pas être vérifié dans l'environnement de test, qui n'a pas la police] → Les captures de contrôle sont en Arial, c'est-à-dire la police de secours. La vérification finale en Aptos se fait sur un poste Windows 11.
- [Le texte des erreurs n'est pas en Point, ni celui des succès en vert] → Point reste visible par le marqueur et le fond rouge pâle ; le texte en Cavalier garantit la lisibilité. C'est un écart conscient et documenté.

## Contrastes vérifiés (WCAG AA, texte courant ≥ 4,5:1)

| Texte / fond | Ratio |
|---|---|
| Noir / Page | 18,8 |
| Violine / Page (titres) | 12,9 |
| Gris `#555555` / Page | 6,7 |
| Gris `#555555` / crème des champs | 7,0 |
| `#F3E9DC` / Cavalier (bouton principal) | 8,7 |
| Cavalier / Page (bouton du bandeau) | 9,4 |
| Blanc / Violine (bandeau, onglet actif) | 14,3 |
| `#F3E9DC` / Violine foncé (messages du bandeau) | 13,8 |
| Cavalier / rose pâle (puces, note actuelle) | 8,4 |
| Cavalier / rouge pâle (erreurs) | 9,0 |
| Texte teinté `#4A3A3F` / blanc et crème | 10,7 / 10,1 |
| *Écartés : blanc / Point 3,8 ; Violine / Point 3,8 ; vert / blanc 3,4* | — |
