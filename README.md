# team_feelings
Ressenti de l'équipe après un sprint

## Développement avec Spec Kit

Ce dépôt utilise la méthode [Spec Kit](https://github.com/github/spec-kit) (Spec-Driven Development), intégrée à Claude Code.

Workflow (skills Claude Code, dans `.claude/skills/`) :

1. `/speckit-constitution` — définir les principes du projet (`.specify/memory/constitution.md`)
2. `/speckit-specify` — décrire la fonctionnalité (le *quoi* et le *pourquoi*)
3. `/speckit-clarify` *(optionnel)* — lever les ambiguïtés de la spec
4. `/speckit-plan` — plan technique (stack, architecture)
5. `/speckit-checklist` *(optionnel)* — checklists qualité
6. `/speckit-tasks` — découper en tâches
7. `/speckit-analyze` *(optionnel)* — vérifier la cohérence spec / plan / tâches
8. `/speckit-implement` — implémenter

Les specs sont générées dans `specs/<numéro>-<fonctionnalité>/`.

Pour mettre à jour la CLI : `uv tool install specify-cli --force --from git+https://github.com/github/spec-kit.git`
