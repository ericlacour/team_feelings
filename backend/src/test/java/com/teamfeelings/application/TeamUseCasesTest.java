package com.teamfeelings.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.teamfeelings.PostgresTestBase;
import com.teamfeelings.application.Views.ClosedSprint;
import com.teamfeelings.application.Views.OpenedSprint;
import com.teamfeelings.application.Views.SprintSummary;
import com.teamfeelings.application.Views.TeamView;
import com.teamfeelings.domain.DomainException;
import com.teamfeelings.domain.Feeling;
import com.teamfeelings.domain.Problem;
import com.teamfeelings.domain.SprintResults;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;

/** Cas d'usage sur PostgreSQL : règles, révision, notification après commit. */
@SpringBootTest
class TeamUseCasesTest extends PostgresTestBase {

  /** Notifications reçues, par équipe. */
  static final Map<String, List<Long>> NOTIFIED = new ConcurrentHashMap<>();

  @TestConfiguration
  static class RecordingNotifier {
    @Bean
    @Primary
    TeamNotifier recordingNotifier() {
      return (teamId, revision) ->
          NOTIFIED.computeIfAbsent(teamId, k -> new CopyOnWriteArrayList<>()).add(revision);
    }
  }

  @Autowired TeamCommands commands;
  @Autowired TeamQueries queries;
  @Autowired JdbcTemplate jdbc;

  private String team;

  @BeforeEach
  void newTeam() {
    team = commands.joinTeam("Licorne " + UUID.randomUUID().toString().substring(0, 13)).teamId();
  }

  private List<Long> notified() {
    return NOTIFIED.getOrDefault(team, List.of());
  }

  private long revision() {
    return jdbc.queryForObject("select revision from team where team_id = ?", Long.class, team);
  }

  private static void refused(Runnable action, Problem problem) {
    assertThatThrownBy(action::run)
        .isInstanceOfSatisfying(
            DomainException.class, e -> assertThat(e.problem()).isEqualTo(problem));
  }

  @Test
  @DisplayName("Création implicite, casse différente, identifiant opaque de 22 caractères")
  void joinTeam() {
    String name = "Dragon " + UUID.randomUUID().toString().substring(0, 13);
    TeamView created = commands.joinTeam("  " + name + " ");
    assertThat(created.teamId()).matches("[A-Za-z0-9_-]{22}");
    assertThat(created.name()).isEqualTo(name);
    assertThat(created.scale()).isEqualTo(5);
    commands.setScale(created.teamId(), 7);
    assertThat(commands.joinTeam(name.toUpperCase(Locale.ROOT)))
        .isEqualTo(new TeamView(created.teamId(), name, 7));
    refused(() -> commands.joinTeam(" "), Problem.TEAM_NAME_REQUIRED);
    refused(() -> commands.joinTeam("x".repeat(41)), Problem.TEAM_NAME_TOO_LONG);
  }

  @Test
  @DisplayName("Chaque écriture incrémente la révision et prévient après le commit")
  void revisionAndNotification() {
    commands.setScale(team, 10);
    OpenedSprint s12 = commands.openSprint(team, "Sprint 12");
    commands.setComment(team, s12.sprintId(), "Bonne livraison");
    commands.saveFeeling(team, s12.sprintId(), "Alice", 4);
    commands.closeSprint(team);
    assertThat(notified()).containsExactly(1L, 2L, 3L, 4L, 5L);
    assertThat(revision()).isEqualTo(5);
  }

  @Test
  @DisplayName("Un échec de validation ne modifie rien et ne prévient personne")
  void refusedWritesChangeNothing() {
    OpenedSprint s12 = commands.openSprint(team, "Sprint 12");
    commands.saveFeeling(team, s12.sprintId(), "Alice", 4);
    long before = revision();
    int notifications = notified().size();

    refused(() -> commands.setScale(team, 11), Problem.SCALE_OUT_OF_RANGE);
    refused(() -> commands.openSprint(team, ""), Problem.SPRINT_LABEL_REQUIRED);
    refused(
        () -> commands.setComment(team, s12.sprintId(), "c".repeat(201)), Problem.COMMENT_TOO_LONG);
    refused(() -> commands.saveFeeling(team, s12.sprintId(), "Bob", null), Problem.NOTE_REQUIRED);
    refused(() -> commands.saveFeeling(team, s12.sprintId(), "Bob", 6), Problem.NOTE_OUT_OF_RANGE);
    refused(() -> commands.saveFeeling(team, s12.sprintId(), " ", 3), Problem.PSEUDO_REQUIRED);
    refused(() -> commands.saveFeeling(team, 999_999_999L, "Bob", 3), Problem.SPRINT_NOT_FOUND);
    refused(() -> commands.setComment(team, 999_999_999L, "x"), Problem.SPRINT_NOT_FOUND);

    assertThat(revision()).isEqualTo(before);
    assertThat(notified()).hasSize(notifications);
    assertThat(queries.getTeamState(team, "alice").sprint().myFeeling().note()).isEqualTo(4);
    assertThat(queries.getTeamState(team, "x").scale()).isEqualTo(5);
  }

  @Test
  @DisplayName("Équipe inconnue : refusée en lecture comme en écriture")
  void unknownTeam() {
    String unknown = "inconnue-inconnue-xxx0";
    refused(() -> commands.setScale(unknown, 5), Problem.TEAM_NOT_FOUND);
    refused(() -> commands.closeSprint(unknown), Problem.TEAM_NOT_FOUND);
    refused(() -> queries.getTeamState(unknown, "Alice"), Problem.TEAM_NOT_FOUND);
    refused(() -> queries.listSprints(unknown), Problem.TEAM_NOT_FOUND);
    refused(() -> queries.getSprintResults(unknown, 1), Problem.TEAM_NOT_FOUND);
  }

  @Test
  @DisplayName("Sprint d'une autre équipe : introuvable")
  void sprintOfAnotherTeam() {
    String other =
        commands.joinTeam("Autre " + UUID.randomUUID().toString().substring(0, 13)).teamId();
    long foreign = commands.openSprint(other, "Sprint 1").sprintId();
    commands.openSprint(team, "Sprint 1");
    refused(() -> commands.setComment(team, foreign, "x"), Problem.SPRINT_NOT_FOUND);
    refused(() -> commands.saveFeeling(team, foreign, "Alice", 3), Problem.SPRINT_NOT_FOUND);
    refused(() -> queries.getSprintResults(team, foreign), Problem.SPRINT_NOT_FOUND);
  }

  @Test
  @DisplayName(
      "Ouverture : le sprint précédent est clos, libellé clos refusé, libellé en cours sans effet")
  void openSprint() {
    OpenedSprint s11 = commands.openSprint(team, "Sprint 11");
    assertThat(s11.closed()).isNull();
    OpenedSprint s12 = commands.openSprint(team, "Sprint 12");
    assertThat(s12.closed()).isEqualTo("Sprint 11");
    commands.saveFeeling(team, s12.sprintId(), "Alice", 4);

    int notifications = notified().size();
    assertThat(commands.openSprint(team, " sprint 12 "))
        .isEqualTo(new OpenedSprint(s12.sprintId(), "Sprint 12", null));
    assertThat(notified()).hasSize(notifications);

    assertThatThrownBy(() -> commands.openSprint(team, "sprint 11"))
        .hasMessage(
            "Le sprint « Sprint 11 » existe déjà et il est clos : choisissez un autre libellé.");
    var state = queries.getTeamState(team, "Alice");
    assertThat(state.sprint().label()).isEqualTo("Sprint 12");
    assertThat(state.sprint().closed()).isFalse();
    assertThat(state.sprint().myFeeling().note()).isEqualTo(4);
    assertThat(queries.listSprints(team))
        .containsExactly(
            new SprintSummary(s12.sprintId(), "Sprint 12", true, false),
            new SprintSummary(s11.sprintId(), "Sprint 11", false, true));
  }

  @Test
  @DisplayName("Clôture définitive : nombre de votes, pas de seconde clôture, sprint clos affiché")
  void closeSprint() {
    refused(() -> commands.closeSprint(team), Problem.NO_OPEN_SPRINT);
    OpenedSprint s12 = commands.openSprint(team, "Sprint 12");
    for (String pseudo : List.of("Alice", "Bob", "Carole", "David")) {
      commands.saveFeeling(team, s12.sprintId(), pseudo, 3);
    }
    assertThat(commands.closeSprint(team)).isEqualTo(new ClosedSprint("Sprint 12", 4));
    assertThatThrownBy(() -> commands.closeSprint(team))
        .hasMessage("Le sprint « Sprint 12 » est déjà clos.");
    assertThat(queries.getTeamState(team, "Alice").sprint().closed()).isTrue();
    assertThatThrownBy(() -> commands.saveFeeling(team, s12.sprintId(), "Alice", 5))
        .hasMessage("Le sprint « Sprint 12 » est clos : les votes ne sont plus modifiables.");
    assertThat(commands.setComment(team, s12.sprintId(), "  Synthèse de la rétro ").comment())
        .isEqualTo("Synthèse de la rétro");
    assertThat(queries.getTeamState(team, "Bob").sprint().comment())
        .isEqualTo("Synthèse de la rétro");
  }

  @Test
  @DisplayName("Vote : sans sprint refusé ; même pseudo avec une autre casse remplace la note")
  void saveFeeling() {
    assertThatThrownBy(() -> commands.saveFeeling(team, 1, "Alice", 3))
        .hasMessage("Aucun sprint n'est ouvert : attendez que l'animateur ouvre le sprint.");
    OpenedSprint s12 = commands.openSprint(team, "Sprint 12");
    commands.saveFeeling(team, s12.sprintId(), "Alice", 2);
    Feeling replaced = commands.saveFeeling(team, s12.sprintId(), " alice ", 4);
    assertThat(replaced.pseudo()).isEqualTo("alice");
    assertThat(replaced.scale()).isEqualTo(5);
    assertThat(queries.getTeamState(team, "ALICE").sprint().myFeeling().note()).isEqualTo(4);
    assertThat(queries.getTeamState(team, "Bob").sprint().myFeeling()).isNull();
    assertThat(queries.getSprintResults(team, s12.sprintId()).votes()).isEqualTo(1);
  }

  @Test
  @DisplayName("Changement d'échelle : les ressentis gardent leur échelle, résultats recalculés")
  void scaleChange() {
    OpenedSprint s1 = commands.openSprint(team, "Sprint 1");
    commands.saveFeeling(team, s1.sprintId(), "Alice", 4);
    commands.saveFeeling(team, s1.sprintId(), "Bob", 1);
    commands.saveFeeling(team, s1.sprintId(), "Carole", 1);
    commands.closeSprint(team);
    commands.setScale(team, 10);
    var mine = queries.getTeamState(team, "Alice").sprint().myFeeling();
    assertThat(mine.note()).isEqualTo(4);
    assertThat(mine.scale()).isEqualTo(5);
    SprintResults results = queries.getSprintResults(team, s1.sprintId());
    assertThat(results.scale()).isEqualTo(10);
    assertThat(results.average()).isEqualTo(3.25);
    assertThat(results.convertedCount()).isEqualTo(3);
  }

  @Test
  @DisplayName("Résultats : sprint précédent et masquage du sprint ouvert")
  void results() {
    OpenedSprint s1 = commands.openSprint(team, "Sprint 1");
    for (String pseudo : List.of("Alice", "Bob", "Carole")) {
      commands.saveFeeling(team, s1.sprintId(), pseudo, 4);
    }
    OpenedSprint s2 = commands.openSprint(team, "Sprint 2");
    commands.saveFeeling(team, s2.sprintId(), "Bob", 5);
    SprintResults open = queries.getSprintResults(team, s2.sprintId());
    assertThat(open.average()).isNull();
    assertThat(open.voters()).containsExactly("Bob");
    assertThat(open.previous()).isEqualTo(new SprintResults.Previous("Sprint 1", 4.0));
    SprintResults first = queries.getSprintResults(team, s1.sprintId());
    assertThat(first.average()).isEqualTo(4.0);
    assertThat(first.previous()).isNull();
  }
}
