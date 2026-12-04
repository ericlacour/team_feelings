package com.teamfeelings;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

/** Les migrations Flyway s'appliquent au démarrage, sur une base vide, avec leurs contraintes. */
@SpringBootTest
class FlywayMigrationTest extends PostgresTestBase {

  @Autowired JdbcTemplate jdbc;

  @Test
  void appliesAllMigrationsAtStartup() {
    assertThat(
            jdbc.queryForList(
                "SELECT version FROM flyway_schema_history WHERE success ORDER BY installed_rank",
                String.class))
        .containsExactly("1", "2");
    assertThat(jdbc.queryForObject("SELECT obj_description('public'::regnamespace)", String.class))
        .isEqualTo("Team Feelings : ressenti de sprint");
  }

  @Test
  void createsTheTeamSprintAndFeelingTables() {
    assertThat(
            jdbc.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
                    + " AND table_name IN ('team', 'sprint', 'feeling') ORDER BY table_name",
                String.class))
        .containsExactly("feeling", "sprint", "team");
    assertThat(
            jdbc.queryForList(
                "SELECT conname FROM pg_constraint WHERE conname IN ('team_name_key_uq',"
                    + " 'sprint_label_key_uq', 'team_scale_ck', 'feeling_scale_ck',"
                    + " 'feeling_note_ck') ORDER BY conname",
                String.class))
        .containsExactly(
            "feeling_note_ck",
            "feeling_scale_ck",
            "sprint_label_key_uq",
            "team_name_key_uq",
            "team_scale_ck");
  }

  @Test
  void teamNameKeyIsUnique() {
    String key = "équipe " + UUID.randomUUID().toString().substring(0, 8);
    insertTeam(id(), key, 5);
    assertThatThrownBy(() -> insertTeam(id(), key, 5))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("team_name_key_uq");
  }

  @Test
  void teamScaleStaysBetween3And10() {
    assertThatThrownBy(() -> insertTeam(id(), "k" + id(), 2)).hasMessageContaining("team_scale_ck");
    assertThatThrownBy(() -> insertTeam(id(), "k" + id(), 11))
        .hasMessageContaining("team_scale_ck");
    insertTeam(id(), "k" + id(), 3);
    insertTeam(id(), "k" + id(), 10);
  }

  @Test
  void sprintLabelKeyIsUniquePerTeam() {
    String a = id();
    String b = id();
    insertTeam(a, "k" + a, 5);
    insertTeam(b, "k" + b, 5);
    insertSprint(a, "sprint 1");
    insertSprint(b, "sprint 1");
    assertThatThrownBy(() -> insertSprint(a, "sprint 1"))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("sprint_label_key_uq");
  }

  @Test
  void feelingNoteStaysWithinItsScale() {
    String team = id();
    insertTeam(team, "k" + team, 5);
    long sprint = insertSprint(team, "s");
    assertThatThrownBy(() -> insertFeeling(sprint, "a", 0, 5))
        .hasMessageContaining("feeling_note_ck");
    assertThatThrownBy(() -> insertFeeling(sprint, "b", 6, 5))
        .hasMessageContaining("feeling_note_ck");
    assertThatThrownBy(() -> insertFeeling(sprint, "c", 1, 11))
        .hasMessageContaining("feeling_scale_ck");
    insertFeeling(sprint, "d", 5, 5);
    assertThatThrownBy(() -> insertFeeling(sprint, "d", 4, 5))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  private static String id() {
    return UUID.randomUUID().toString().replace("-", "").substring(0, 22);
  }

  private void insertTeam(String teamId, String nameKey, int scale) {
    jdbc.update(
        "INSERT INTO team (team_id, name, name_key, scale, created_at) VALUES (?, ?, ?, ?, now())",
        teamId,
        nameKey,
        nameKey,
        scale);
  }

  private long insertSprint(String teamId, String labelKey) {
    return jdbc.queryForObject(
        "INSERT INTO sprint (team_id, label, label_key, opened_at) VALUES (?, ?, ?, now())"
            + " RETURNING sprint_id",
        Long.class,
        teamId,
        labelKey,
        labelKey);
  }

  private void insertFeeling(long sprintId, String pseudo, int note, int scale) {
    jdbc.update(
        "INSERT INTO feeling (sprint_id, pseudo, pseudo_key, note, scale, updated_at)"
            + " VALUES (?, ?, ?, ?, ?, now())",
        sprintId,
        pseudo,
        pseudo,
        note,
        scale);
  }
}
