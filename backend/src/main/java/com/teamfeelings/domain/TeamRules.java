package com.teamfeelings.domain;

/** Règles d'état d'une équipe : ouverture, clôture et vote. */
public final class TeamRules {

  private TeamRules() {}

  /** Voir {@link SprintOpening}. */
  public static SprintOpening openSprint(String label, Sprint sameLabel, Sprint current) {
    return SprintOpening.decide(label, sameLabel, current);
  }

  /** Le sprint en cours, s'il peut être clos. */
  public static Sprint sprintToClose(Sprint current) {
    if (current == null) {
      throw Problem.NO_OPEN_SPRINT.error();
    }
    if (current.closed()) {
      throw Problem.SPRINT_ALREADY_CLOSED.error(current.label());
    }
    return current;
  }

  /**
   * Vérifie qu'un ressenti peut être enregistré pour {@code target} : l'équipe a un sprint en cours
   * et le sprint visé n'est pas clos.
   */
  public static void checkVote(Sprint current, Sprint target) {
    if (current == null) {
      throw Problem.NO_SPRINT_TO_VOTE.error();
    }
    if (target.closed()) {
      throw Problem.SPRINT_CLOSED.error(target.label());
    }
  }
}
