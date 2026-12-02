# Design

## Context

Voir `proposal.md` (Why). La mise en page en deux colonnes du change `2026-12-02-ajuster-ecran-animateur` (design D3) est conservée ; seule la hauteur du bloc Pilotage est en cause (environ 520 px avec messages, pour une zone utile de 670 px moins l'en-tête).

## Goals / Non-Goals

**Goals:**
- Bloc Pilotage d'au plus ~450 px de haut avec son message, pour que l'écran animateur tienne dans 600 px.

**Non-Goals:**
- Masquer automatiquement les messages de confirmation : ils restent affichés jusqu'à l'action suivante.

## Decisions

### D1 : Échelle sur une ligne

Le libellé, raccourci en « Échelle : de 1 à », le champ et le bouton tiennent sur une ligne (grille `1fr auto auto`), le message passe en dessous sur toute la largeur. Gain d'environ 30 px.

### D2 : Commentaire plus compact

Zone de 4 lignes, nécessaires pour afficher un commentaire de 200 caractères en entier dans la colonne Pilotage. Compteur à gauche et bouton « Enregistrer » à droite, sur la même ligne. Gain d'environ 40 px. Les marges haute et basse de la page passent à 16 px.

### D3 : Bandeau resserré

Dans le bandeau uniquement : titre 18 px, espacements de 14 px, boutons à 8 × 18 px de padding, messages en 12 px avec une pastille plus fine. Les champs gardent leur hauteur pour rester faciles à cliquer.

- *Alternative écartée* : un bloc Pilotage repliable (un clic de plus à chaque sprint).

### D5 : Un seul message pour le bloc Pilotage

Les trois messages du bloc (échelle, sprint, commentaire) sont remplacés par une ligne de message unique sous le titre « Pilotage », qui affiche le résultat de la dernière action, succès ou erreur. Le libellé d'origine des messages est inchangé (« Échelle enregistrée : de 1 à 10. », « Le libellé du sprint est obligatoire. »…). Gain d'environ 50 px avec messages affichés.

- *Alternative écartée* : masquer les messages après quelques secondes. La hauteur varierait encore pendant l'affichage, et un message d'erreur disparaîtrait avant d'être lu.

### D4 : Test durci

Le parcours e2e vérifie à 1366 × 600, avec les messages de confirmation du Pilotage et du ressenti affichés, que `document.documentElement.scrollHeight <= window.innerHeight`.

## Risks / Trade-offs

- [Police Aptos un peu plus large que la police de secours Arial utilisée dans les tests] → La marge entre la hauteur mesurée et 600 px est vérifiée et indiquée dans le rapport de test.
