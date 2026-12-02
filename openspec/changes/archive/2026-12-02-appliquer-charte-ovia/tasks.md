# Tasks

## 1. Charte OVIA

- [x] 1.1 Réécrire les jetons de `:root` dans `web/style.css` selon D1 (noms OVIA + jetons de rôle) — vérif : plus aucune ancienne variable `--couleur-*` dans `web/`
- [x] 1.2 Appliquer D2 et D4 à tous les composants (fond, filet, titres, rubrique, boutons, champs, bandeau, sélecteur, puces, messages, cartes, mouvement réduit) — vérif : captures d'écran connexion, animateur et membre conformes au tableau D2
- [x] 1.3 Passer à la police Aptos avec secours Arial et retirer Google Fonts de `web/index.html` (D3) — vérif : `grep -r googleapis web/` ne renvoie rien ; la police calculée commence par « Aptos »
- [x] 1.4 README : mentionner la charte `docs/charte-graphique-ovia.md` — vérif : le lien pointe vers le fichier versionné

## 2. Vérification d'ensemble

- [x] 2.1 Rejouer `npm test` et `npm run test:e2e`, sans régression de comportement — vérif : 33/33 et 27/27
- [x] 2.2 Contrôler les contrastes des couples texte/fond utilisés (WCAG AA ≥ 4,5:1 pour le texte courant) — vérif : tableau des ratios calculés, tous conformes

## Workflow follow-up

- Archiver le change avec `/openspec-archive-change`.
