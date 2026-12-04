package com.teamfeelings.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Ouverture, clôture et vote : scénarios de pilotage-sprint et ressenti-sprint. */
class TeamRulesTest {

  private static final Instant OPENED = Instant.parse("2026-11-20T09:00:00Z");
  private static final Instant CLOSED = Instant.parse("2026-12-04T17:00:00Z");

  private static Sprint open(long id, String label) {
    return new Sprint(id, label, "", OPENED, null);
  }

  private static Sprint closed(long id, String label) {
    return new Sprint(id, label, "", OPENED, CLOSED);
  }

  @Test
  @DisplayName("Ouverture d'un nouveau sprint : équipe sans sprint")
  void firstSprint() {
    assertThat(TeamRules.openSprint("Sprint 12", null, null))
        .isEqualTo(new SprintOpening.Create("Sprint 12", null));
  }

  @Test
  @DisplayName("Le sprint précédent est clos automatiquement")
  void previousClosed() {
    Sprint sprint11 = open(11, "Sprint 11");
    assertThat(TeamRules.openSprint("Sprint 12", null, sprint11))
        .isEqualTo(new SprintOpening.Create("Sprint 12", sprint11));
  }

  @Test
  @DisplayName("Ouverture après une clôture : rien à clore")
  void afterClosure() {
    assertThat(TeamRules.openSprint("Sprint 12", null, closed(11, "Sprint 11")))
        .isEqualTo(new SprintOpening.Create("Sprint 12", null));
  }

  @Test
  @DisplayName("Libellé déjà utilisé par un sprint clos : refusé avec le libellé d'origine")
  void labelOfClosedSprint() {
    Sprint sprint11 = closed(11, "Sprint 11");
    assertThatThrownBy(() -> TeamRules.openSprint("sprint 11", sprint11, open(12, "Sprint 12")))
        .isInstanceOfSatisfying(
            DomainException.class,
            e -> assertThat(e.problem()).isEqualTo(Problem.LABEL_OF_CLOSED_SPRINT))
        .hasMessage(
            "Le sprint « Sprint 11 » existe déjà et il est clos : choisissez un autre libellé.");
  }

  @Test
  @DisplayName("Libellé du sprint en cours ouvert : sans effet")
  void currentLabel() {
    Sprint sprint12 = open(12, "Sprint 12");
    assertThat(TeamRules.openSprint("sprint 12", sprint12, sprint12))
        .isEqualTo(new SprintOpening.Unchanged(sprint12));
  }

  @Test
  @DisplayName("Clôture confirmée : le sprint en cours ouvert peut être clos")
  void closeCurrent() {
    Sprint sprint12 = open(12, "Sprint 12");
    assertThat(TeamRules.sprintToClose(sprint12)).isSameAs(sprint12);
  }

  @Test
  @DisplayName("Aucun sprint à clore : équipe sans sprint")
  void nothingToClose() {
    assertThatThrownBy(() -> TeamRules.sprintToClose(null))
        .isInstanceOf(DomainException.class)
        .hasMessage("Aucun sprint n'est ouvert.");
  }

  @Test
  @DisplayName("Aucun sprint à clore : clôture définitive, pas de seconde clôture")
  void alreadyClosed() {
    assertThatThrownBy(() -> TeamRules.sprintToClose(closed(12, "Sprint 12")))
        .isInstanceOfSatisfying(
            DomainException.class,
            e -> assertThat(e.problem().kind()).isEqualTo(Problem.Kind.CONFLICT))
        .hasMessage("Le sprint « Sprint 12 » est déjà clos.");
  }

  @Test
  @DisplayName("Saisie réussie : vote accepté sur le sprint en cours ouvert")
  void voteAccepted() {
    Sprint sprint12 = open(12, "Sprint 12");
    TeamRules.checkVote(sprint12, sprint12);
  }

  @Test
  @DisplayName("Équipe sans sprint : vote refusé")
  void voteWithoutSprint() {
    assertThatThrownBy(() -> TeamRules.checkVote(null, null))
        .isInstanceOf(DomainException.class)
        .hasMessage("Aucun sprint n'est ouvert : attendez que l'animateur ouvre le sprint.");
  }

  @Test
  @DisplayName("Vote envoyé après la clôture : refusé")
  void voteOnClosedSprint() {
    Sprint sprint12 = closed(12, "Sprint 12");
    assertThatThrownBy(() -> TeamRules.checkVote(sprint12, sprint12))
        .isInstanceOfSatisfying(
            DomainException.class, e -> assertThat(e.problem()).isEqualTo(Problem.SPRINT_CLOSED))
        .hasMessage("Le sprint « Sprint 12 » est clos : les votes ne sont plus modifiables.");
  }

  @Test
  @DisplayName("Vote sur un ancien sprint, clos par l'ouverture du suivant : refusé")
  void voteOnOlderSprint() {
    assertThatThrownBy(() -> TeamRules.checkVote(open(12, "Sprint 12"), closed(11, "Sprint 11")))
        .hasMessage("Le sprint « Sprint 11 » est clos : les votes ne sont plus modifiables.");
  }

  @Test
  @DisplayName("Catégories d'erreur : saisie, introuvable, conflit")
  void kinds() {
    assertThat(Problem.PSEUDO_REQUIRED.kind()).isEqualTo(Problem.Kind.INVALID);
    assertThat(Problem.TEAM_NOT_FOUND.kind()).isEqualTo(Problem.Kind.NOT_FOUND);
    assertThat(Problem.TEAM_NOT_FOUND.error())
        .hasMessage("Cette équipe n'existe pas : reconnectez-vous.");
    assertThat(Problem.SPRINT_NOT_FOUND.error()).hasMessage("Ce sprint n'existe pas.");
    assertThat(Problem.SPRINT_CLOSED.kind()).isEqualTo(Problem.Kind.CONFLICT);
  }
}
