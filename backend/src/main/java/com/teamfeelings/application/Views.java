package com.teamfeelings.application;

import java.time.Instant;

/** Vues renvoyées par les cas d'usage, telles que décrites par le contrat. */
public final class Views {

  private Views() {}

  /** Une équipe rejointe. */
  public record TeamView(String teamId, String name, int scale) {}

  /** État de l'équipe vu par un pseudo : seulement son propre ressenti. */
  public record TeamState(String teamId, String name, int scale, CurrentSprint sprint) {}

  /** Sprint en cours, avec le ressenti du pseudo demandé ou {@code null}. */
  public record CurrentSprint(
      long sprintId, String label, String comment, boolean closed, MyFeeling myFeeling) {}

  /** Ressenti du pseudo demandé. */
  public record MyFeeling(int note, int scale, Instant updatedAt) {}

  /** Sprint ouvert ; {@code closed} est le libellé du sprint clos au passage, ou {@code null}. */
  public record OpenedSprint(long sprintId, String label, String closed) {}

  /** Sprint clos et nombre de votes reçus. */
  public record ClosedSprint(String label, int votes) {}

  /** Commentaire enregistré. */
  public record SprintComment(String label, String comment) {}

  /** Entrée de la liste des sprints. */
  public record SprintSummary(long sprintId, String label, boolean current, boolean closed) {}
}
