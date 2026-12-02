# Proposal

## Why

Lors du test sur le poste de l'utilisateur (Windows avec agrandissement d'affichage, police Aptos), la zone utile du navigateur fait environ 670 pixels de haut : la carte du sprint est visible, mais le bas du bloc Pilotage (commentaire et son bouton) oblige encore à défiler. Le critère retenu (1366 × 650, sans message affiché) était trop optimiste.

## What Changes

- L'écran de l'animateur tient entièrement sans défilement, bloc Pilotage compris, dans une zone de 1366 × 600 pixels, même avec les messages de confirmation affichés.
- Bloc Pilotage compacté : échelle sur une seule ligne, libellé d'échelle raccourci, marges de page réduites, compteur et bouton du commentaire sur la même ligne, boutons et messages plus compacts dans le bandeau.
- Le bloc Pilotage n'affiche plus qu'un message à la fois, sous son titre : le résultat de la dernière action (mêmes textes qu'avant).
- Aucun autre changement fonctionnel : mêmes champs, mêmes règles.

## Capabilities

### New Capabilities
Aucune.

### Modified Capabilities
- `ressenti-sprint` : l'exigence « Sprint en cours visible sans défilement » passe à une zone de 1366 × 600 pixels sur ordinateur, couvre tout l'écran de l'animateur et inclut les messages de confirmation.

## Impact

- `web/index.html`, `web/style.css` : disposition du bloc Pilotage.
- `tests/e2e/parcours.mjs` : vérifications à 1366 × 600 avec messages affichés.
