package com.teamfeelings.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.teamfeelings.PostgresTestBase;
import com.teamfeelings.application.FeelingRepository;
import com.teamfeelings.application.SprintRepository;
import com.teamfeelings.application.TeamRepository;
import com.teamfeelings.application.Transactions;
import com.teamfeelings.domain.Feeling;
import com.teamfeelings.domain.Normalization;
import com.teamfeelings.domain.Sprint;
import com.teamfeelings.domain.Team;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

/** Écriture et relecture des équipes, sprints et ressentis sur PostgreSQL. */
@SpringBootTest
class PersistenceAdaptersTest extends PostgresTestBase {

  private static final Instant T = Instant.parse("2026-12-04T09:00:00Z");

  @Autowired TeamRepository teams;
  @Autowired SprintRepository sprints;
  @Autowired FeelingRepository feelings;
  @Autowired Transactions transactions;

  private static String newId() {
    return UUID.randomUUID().toString().replace("-", "").substring(0, 22);
  }

  private String newTeam(String name) {
    String id = newId();
    assertThat(teams.insertIfAbsent(id, name, Normalization.key(name), 5, T)).isTrue();
    return id;
  }

  @Test
  void writesAndReadsATeam() {
    String name = "Licorne " + newId().substring(0, 6);
    String id = newTeam(name);
    assertThat(teams.find(id)).contains(new Team(id, name, 5, null, 0));
    assertThat(teams.findByNameKey(Normalization.key("  " + name.toUpperCase(Locale.ROOT) + " ")))
        .map(Team::teamId)
        .contains(id);
    teams.updateScale(id, 10);
    assertThat(teams.bumpRevision(id)).isEqualTo(1);
    assertThat(teams.bumpRevision(id)).isEqualTo(2);
    assertThat(transactions.inTransaction(() -> teams.lock(id)))
        .contains(new Team(id, name, 10, null, 2));
    assertThat(teams.find("inconnue-inconnue-xxxx")).isEmpty();
    assertThat(teams.lock("inconnue-inconnue-xxxx")).isEmpty();
  }

  @Test
  void teamNameIsUniqueWithoutRegardToCase() {
    String name = "Dragon " + newId().substring(0, 6);
    String first = newTeam(name);
    assertThat(
            teams.insertIfAbsent(
                newId(), name.toLowerCase(Locale.ROOT), Normalization.key(name), 5, T))
        .isFalse();
    assertThat(teams.findByNameKey(Normalization.key(name.toLowerCase(Locale.ROOT))))
        .map(Team::name)
        .contains(name);
    assertThat(teams.find(first)).isPresent();
  }

  @Test
  void writesAndReadsSprintsNewestFirst() {
    String team = newTeam("Équipe " + newId().substring(0, 6));
    long s1 = sprints.insert(team, "Sprint 1", "sprint 1", T);
    long s2 = sprints.insert(team, "Sprint 2", "sprint 2", T.plus(1, ChronoUnit.DAYS));
    long s3 = sprints.insert(team, "Sprint 3", "sprint 3", T.plus(1, ChronoUnit.DAYS));
    teams.updateCurrentSprint(team, s3);
    assertThat(teams.find(team).orElseThrow().currentSprintId()).isEqualTo(s3);

    sprints.close(s1, T.plus(2, ChronoUnit.HOURS));
    sprints.close(s1, T.plus(5, ChronoUnit.HOURS)); // déjà clos : date inchangée
    sprints.updateComment(s2, "Bonne livraison");

    assertThat(sprints.listByTeam(team)).extracting(Sprint::sprintId).containsExactly(s3, s2, s1);
    assertThat(sprints.find(team, s1))
        .contains(new Sprint(s1, "Sprint 1", "", T, T.plus(2, ChronoUnit.HOURS)));
    assertThat(sprints.find(team, s2).orElseThrow().comment()).isEqualTo("Bonne livraison");
    assertThat(sprints.findByLabelKey(team, "sprint 2").map(Sprint::sprintId)).contains(s2);
    assertThat(sprints.find(newTeam("Autre " + newId().substring(0, 6)), s1)).isEmpty();
  }

  @Test
  void sprintLabelIsUniquePerTeamWithoutRegardToCase() {
    String team = newTeam("Casse " + newId().substring(0, 6));
    sprints.insert(team, "Sprint 11", Normalization.key("Sprint 11"), T);
    assertThat(sprints.findByLabelKey(team, Normalization.key(" SPRINT 11 "))).isPresent();
  }

  @Test
  void feelingIsReplacedForTheSamePseudoKey() {
    String team = newTeam("Ressentis " + newId().substring(0, 6));
    long sprint = sprints.insert(team, "Sprint 12", "sprint 12", T);
    feelings.upsert(sprint, "alice", new Feeling("Alice", 2, 5, T));
    feelings.upsert(sprint, "bob", new Feeling("Bob", 3, 5, T));
    feelings.upsert(sprint, "alice", new Feeling("alice", 4, 10, T.plusSeconds(60)));

    assertThat(feelings.count(sprint)).isEqualTo(2);
    assertThat(feelings.find(sprint, "alice"))
        .contains(new Feeling("alice", 4, 10, T.plusSeconds(60)));
    assertThat(feelings.find(sprint, "carole")).isEmpty();
    assertThat(feelings.listBySprint(sprint))
        .extracting(Feeling::pseudo)
        .containsExactlyInAnyOrder("alice", "Bob");
  }
}
