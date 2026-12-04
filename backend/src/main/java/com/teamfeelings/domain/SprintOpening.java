package com.teamfeelings.domain;

/**
 * Décision d'ouverture d'un sprint (spec pilotage-sprint, « Ouverture d'un sprint ») : un libellé
 * déjà pris par un sprint clos est refusé ; celui du sprint en cours ouvert ne change rien ; sinon
 * un nouveau sprint est créé et le sprint en cours, s'il est encore ouvert, est clos.
 */
public sealed interface SprintOpening {

  /** Le sprint en cours, ouvert, porte déjà ce libellé : rien ne change. */
  record Unchanged(Sprint current) implements SprintOpening {}

  /** Nouveau sprint ; {@code toClose} est le sprint en cours à clore, ou {@code null}. */
  record Create(String label, Sprint toClose) implements SprintOpening {}

  /**
   * Décide de l'ouverture.
   *
   * @param label libellé déjà nettoyé et validé
   * @param sameLabel sprint de l'équipe portant ce libellé (sans tenir compte de la casse), ou
   *     {@code null}
   * @param current sprint en cours de l'équipe, ou {@code null}
   */
  static SprintOpening decide(String label, Sprint sameLabel, Sprint current) {
    if (sameLabel != null) {
      if (sameLabel.closed()) {
        throw Problem.LABEL_OF_CLOSED_SPRINT.error(sameLabel.label());
      }
      return new Unchanged(sameLabel);
    }
    return new Create(label, current != null && !current.closed() ? current : null);
  }
}
