package com.teamfeelings.domain;

import java.util.List;

/**
 * Catalogue des erreurs métier, avec leur message français affiché tel quel par le front. Les
 * textes sont ceux du prototype ({@code web/store.js}) ; {@code %s} est remplacé par l'argument.
 */
public enum Problem {
  TEAM_NAME_REQUIRED(Kind.INVALID, "Le nom d'équipe est obligatoire."),
  TEAM_NAME_TOO_LONG(Kind.INVALID, "Le nom d'équipe ne doit pas dépasser 40 caractères."),
  PSEUDO_REQUIRED(Kind.INVALID, "Le pseudo est obligatoire."),
  PSEUDO_TOO_LONG(Kind.INVALID, "Le pseudo ne doit pas dépasser 40 caractères."),
  SCALE_OUT_OF_RANGE(Kind.INVALID, "L'échelle doit être un nombre entier compris entre 3 et 10."),
  SPRINT_LABEL_REQUIRED(Kind.INVALID, "Le libellé du sprint est obligatoire."),
  SPRINT_LABEL_TOO_LONG(Kind.INVALID, "Le libellé du sprint ne doit pas dépasser 30 caractères."),
  COMMENT_TOO_LONG(Kind.INVALID, "Le commentaire ne doit pas dépasser 200 caractères."),
  NOTE_REQUIRED(Kind.INVALID, "Choisissez une note avant de valider."),
  NOTE_OUT_OF_RANGE(Kind.INVALID, "La note doit être un nombre entier compris entre 1 et %s."),
  TEAM_NOT_FOUND(Kind.NOT_FOUND, "Cette équipe n'existe pas : reconnectez-vous."),
  SPRINT_NOT_FOUND(Kind.NOT_FOUND, "Ce sprint n'existe pas."),
  LABEL_OF_CLOSED_SPRINT(
      Kind.CONFLICT, "Le sprint « %s » existe déjà et il est clos : choisissez un autre libellé."),
  NO_OPEN_SPRINT(Kind.CONFLICT, "Aucun sprint n'est ouvert."),
  SPRINT_ALREADY_CLOSED(Kind.CONFLICT, "Le sprint « %s » est déjà clos."),
  NO_SPRINT_TO_VOTE(
      Kind.CONFLICT, "Aucun sprint n'est ouvert : attendez que l'animateur ouvre le sprint."),
  SPRINT_CLOSED(Kind.CONFLICT, "Le sprint « %s » est clos : les votes ne sont plus modifiables.");

  /** Nature de l'erreur, traduite en statut HTTP par l'adaptateur REST. */
  public enum Kind {
    INVALID,
    NOT_FOUND,
    CONFLICT
  }

  private final Kind kind;
  private final String template;

  Problem(Kind kind, String template) {
    this.kind = kind;
    this.template = template;
  }

  public Kind kind() {
    return kind;
  }

  /** L'erreur métier correspondante, avec son message final. */
  public DomainException error(Object... args) {
    if (!template.contains("%s")) {
      return new DomainException(this, template, List.of());
    }
    return new DomainException(this, template.formatted(args), List.of(args));
  }
}
