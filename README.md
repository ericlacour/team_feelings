# team_feelings
Ressenti de l'équipe après un sprint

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
