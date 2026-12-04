package com.teamfeelings.adapter.in.rest;

import static com.teamfeelings.adapter.in.rest.TeamApi.str;
import static org.assertj.core.api.Assertions.assertThat;

import com.teamfeelings.PostgresTestBase;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.JsonNode;

/**
 * Anonymat dans les réponses (specs resultats-sprint et partage-equipe) : aucune réponse n'associe
 * un pseudo à sa note ; rien de chiffré sous le seuil de 3 votes ni pour un sprint ouvert ; l'état
 * ne contient que la note du pseudo demandé.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AnonymityTest extends PostgresTestBase {

  @LocalServerPort int port;

  private TeamApi api;
  private String team;

  @BeforeEach
  void join() {
    api = new TeamApi(port);
    team =
        "/api/teams/"
            + api.put(
                    "/api/teams",
                    "{\"name\":"
                        + str("Anonyme " + UUID.randomUUID().toString().substring(0, 8))
                        + "}")
                .expect(200, "team")
                .json()
                .get("teamId")
                .asString();
  }

  private long open(String label) {
    return api.post(team + "/sprints", "{\"label\":" + str(label) + "}")
        .expect(200, "open-sprint-response")
        .json()
        .get("sprintId")
        .asLong();
  }

  private void vote(long sprint, String pseudo, int note) {
    api.put(
            team + "/sprints/" + sprint + "/feelings",
            "{\"pseudo\":" + str(pseudo) + ",\"note\":" + note + "}")
        .expect(200, "feeling");
  }

  private JsonNode results(long sprint) {
    return api.get(team + "/sprints/" + sprint + "/results").expect(200, "sprint-results").json();
  }

  private void close() {
    api.post(team + "/sprints/current/close", null).expect(200, "close-sprint-response");
  }

  /** Aucun objet du document ne contient à la fois un pseudo et une note. */
  private static void noPseudoNextToANote(JsonNode node, List<String> pseudos) {
    List<JsonNode> objects = new ArrayList<>();
    collect(node, objects);
    for (JsonNode object : objects) {
      boolean hasPseudo =
          object.properties().stream()
              .anyMatch(e -> e.getValue().isString() && pseudos.contains(e.getValue().asString()));
      boolean hasNote = object.has("note") || object.has("notes") || object.has("myFeeling");
      assertThat(hasPseudo && hasNote).as(object.toString()).isFalse();
    }
  }

  private static void collect(JsonNode node, List<JsonNode> objects) {
    if (node.isObject()) {
      objects.add(node);
    }
    node.values().forEach(child -> collect(child, objects));
  }

  private static void nothingNumeric(JsonNode results) {
    assertThat(results.get("average").isNull()).isTrue();
    assertThat(results.get("distribution").isNull()).isTrue();
  }

  @Test
  @DisplayName("Deux votes, sprint clos : votes et votants, ni moyenne ni répartition")
  void twoVotesClosed() {
    long sprint = open("Sprint 12");
    vote(sprint, "Alice", 2);
    vote(sprint, "Carole", 5);
    close();
    JsonNode results = results(sprint);
    assertThat(results.get("votes").asInt()).isEqualTo(2);
    assertThat(results.get("masked").asBoolean()).isTrue();
    assertThat(results.get("missing").asInt()).isEqualTo(1);
    assertThat(results.get("voters").toString()).isEqualTo("[\"Alice\",\"Carole\"]");
    nothingNumeric(results);
    noPseudoNextToANote(results, List.of("Alice", "Carole"));
  }

  @Test
  @DisplayName("Un vote, sprint clos : rien de chiffré")
  void oneVoteClosed() {
    long sprint = open("Sprint 12");
    vote(sprint, "Alice", 4);
    close();
    JsonNode results = results(sprint);
    assertThat(results.get("missing").asInt()).isEqualTo(2);
    nothingNumeric(results);
  }

  @Test
  @DisplayName("Sprint ouvert sous le seuil, puis avec 4 votes : rien de chiffré avant la clôture")
  void openSprintHidden() {
    long sprint = open("Sprint 12");
    vote(sprint, "Alice", 3);
    vote(sprint, "Bob", 4);
    nothingNumeric(results(sprint));
    vote(sprint, "Carole", 4);
    vote(sprint, "David", 5);
    JsonNode four = results(sprint);
    assertThat(four.get("votes").asInt()).isEqualTo(4);
    assertThat(four.get("voters")).hasSize(4);
    assertThat(four.get("masked").asBoolean()).isFalse();
    nothingNumeric(four);
    noPseudoNextToANote(four, List.of("Alice", "Bob", "Carole", "David"));
  }

  @Test
  @DisplayName("Clôture d'un sprint au seuil : résultats chiffrés dès la clôture, puis figés")
  void closureAtThreshold() {
    long sprint = open("Sprint 12");
    vote(sprint, "Alice", 3);
    vote(sprint, "Bob", 4);
    vote(sprint, "Carole", 4);
    vote(sprint, "David", 5);
    close();
    JsonNode results = results(sprint);
    assertThat(results.get("average").asDouble()).isEqualTo(4.0);
    assertThat(results.get("distribution").toString()).isEqualTo("[0,0,1,2,1]");
    api.put(team + "/sprints/" + sprint + "/feelings", "{\"pseudo\":\"Eve\",\"note\":1}")
        .expect(409, null);
    assertThat(results(sprint)).isEqualTo(results);
  }

  @Test
  @DisplayName("Sprint clos par l'ouverture du suivant : résultats chiffrés")
  void closedByTheNextOpening() {
    long s11 = open("Sprint 11");
    vote(s11, "Alice", 2);
    vote(s11, "Bob", 3);
    vote(s11, "Carole", 4);
    long s12 = open("Sprint 12");
    assertThat(results(s11).get("average").asDouble()).isEqualTo(3.0);
    JsonNode current = results(s12);
    assertThat(current.get("previous").get("label").asString()).isEqualTo("Sprint 11");
    assertThat(current.get("previous").get("average").asDouble()).isEqualTo(3.0);
  }

  @Test
  @DisplayName("Moyenne du sprint précédent masquée sous le seuil ou s'il est encore ouvert")
  void previousAverageMasked() {
    long s1 = open("Sprint 1");
    vote(s1, "Alice", 2);
    vote(s1, "Bob", 4);
    long s2 = open("Sprint 2");
    vote(s2, "Alice", 3);
    vote(s2, "Bob", 3);
    vote(s2, "Carole", 3);
    close();
    JsonNode results = results(s2);
    assertThat(results.get("average").asDouble()).isEqualTo(3.0);
    assertThat(results.get("previous").get("average").isNull()).isTrue();
  }

  @Test
  @DisplayName("Note d'un autre membre : l'état ne contient que la note du pseudo demandé")
  void stateHoldsOnlyTheRequestedFeeling() {
    long sprint = open("Sprint 12");
    vote(sprint, "Alice", 4);
    vote(sprint, "Bob", 1);
    JsonNode alice = api.get(team + "/state?pseudo=Alice").expect(200, "team-state").json();
    assertThat(alice.get("sprint").get("myFeeling").get("note").asInt()).isEqualTo(4);
    assertThat(alice.toString()).doesNotContain("Bob");
    JsonNode carole = api.get(team + "/state?pseudo=Carole").expect(200, "team-state").json();
    assertThat(carole.get("sprint").get("myFeeling").isNull()).isTrue();
    assertThat(carole.toString()).doesNotContain("Alice").doesNotContain("Bob");
  }

  @Test
  @DisplayName("Liste des sprints : ni pseudo ni note")
  void sprintListHasNoFeeling() {
    long sprint = open("Sprint 12");
    vote(sprint, "Alice", 4);
    JsonNode list = api.get(team + "/sprints").expect(200, "sprint-list").json();
    assertThat(list.toString()).doesNotContain("Alice").doesNotContain("note");
  }
}
