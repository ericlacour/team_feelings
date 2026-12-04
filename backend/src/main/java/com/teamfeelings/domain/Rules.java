package com.teamfeelings.domain;

/**
 * Validation des saisies, avec les messages du prototype. Chaque méthode renvoie la valeur
 * nettoyée.
 */
public final class Rules {

  private Rules() {}

  public static String teamName(String raw) {
    String name = Normalization.clean(raw);
    if (name.isEmpty()) {
      throw Problem.TEAM_NAME_REQUIRED.error();
    }
    if (name.length() > Limits.NAME_MAX) {
      throw Problem.TEAM_NAME_TOO_LONG.error();
    }
    return name;
  }

  public static String pseudo(String raw) {
    String pseudo = Normalization.clean(raw);
    if (pseudo.isEmpty()) {
      throw Problem.PSEUDO_REQUIRED.error();
    }
    if (pseudo.length() > Limits.NAME_MAX) {
      throw Problem.PSEUDO_TOO_LONG.error();
    }
    return pseudo;
  }

  public static int scale(Integer value) {
    if (value == null || value < Limits.SCALE_MIN || value > Limits.SCALE_MAX) {
      throw Problem.SCALE_OUT_OF_RANGE.error();
    }
    return value;
  }

  public static String sprintLabel(String raw) {
    String label = Normalization.clean(raw);
    if (label.isEmpty()) {
      throw Problem.SPRINT_LABEL_REQUIRED.error();
    }
    if (label.length() > Limits.SPRINT_LABEL_MAX) {
      throw Problem.SPRINT_LABEL_TOO_LONG.error();
    }
    return label;
  }

  /** Commentaire nettoyé ; le texte vide efface le commentaire. */
  public static String comment(String raw) {
    String comment = Normalization.clean(raw);
    if (comment.length() > Limits.COMMENT_MAX) {
      throw Problem.COMMENT_TOO_LONG.error();
    }
    return comment;
  }

  public static int note(Integer value, int scale) {
    if (value == null) {
      throw Problem.NOTE_REQUIRED.error();
    }
    if (value < 1 || value > scale) {
      throw Problem.NOTE_OUT_OF_RANGE.error(scale);
    }
    return value;
  }
}
