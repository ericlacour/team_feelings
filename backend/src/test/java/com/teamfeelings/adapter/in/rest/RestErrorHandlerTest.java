package com.teamfeelings.adapter.in.rest;

import static com.teamfeelings.adapter.in.rest.TeamApi.str;
import static org.assertj.core.api.Assertions.assertThat;

import com.teamfeelings.ContractExamples;
import com.teamfeelings.PostgresTestBase;
import com.teamfeelings.domain.DomainException;
import com.teamfeelings.domain.Problem;
import java.util.Locale;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.MessageSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Le catalogue {@code messages.properties} et les exemples {@code problem} du contrat. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class RestErrorHandlerTest extends PostgresTestBase {

  @LocalServerPort int port;
  @Autowired MessageSource messages;
  @Autowired JsonMapper json;

  @Test
  void everyDomainErrorHasItsCatalogueEntryWithTheSameText() {
    for (Problem problem : Problem.values()) {
      DomainException error = problem.error("Sprint 12");
      Object[] args = error.args().isEmpty() ? null : error.args().toArray();
      String catalogue =
          messages.getMessage("problem." + problem.name(), args, null, Locale.FRENCH);
      assertThat(catalogue).as(problem.name()).isEqualTo(error.getMessage());
    }
  }

  /** Chaque exemple {@code problem} du contrat est la réponse réelle d'un cas provoqué. */
  @Test
  void contractProblemExamplesAreTheMessagesReturned() throws Exception {
    TeamApi api = new TeamApi(port);
    String team =
        "/api/teams/"
            + api.put(
                    "/api/teams",
                    "{\"name\":" + str("Ex " + UUID.randomUUID().toString().substring(0, 8)) + "}")
                .expect(200, "team")
                .json()
                .get("teamId")
                .asString();
    api.post(team + "/sprints", "{\"label\":\"Sprint 11\"}").expect(200, "open-sprint-response");
    long s12 =
        api.post(team + "/sprints", "{\"label\":\"Sprint 12\"}")
            .expect(200, "open-sprint-response")
            .json()
            .get("sprintId")
            .asLong();
    api.post(team + "/sprints/current/close", null).expect(200, "close-sprint-response");

    same("bad-request-malformed-body", api.put(team + "/scale", "{\"scale\":"));
    same("bad-request-scale-out-of-range", api.put(team + "/scale", "{\"scale\":11}"));
    same(
        "bad-request-pseudo-too-long",
        api.put(
            team + "/sprints/" + s12 + "/feelings",
            "{\"pseudo\":" + str("p".repeat(41)) + ",\"note\":3}"));
    same("not-found-team", api.get("/api/teams/AAAAAAAAAAAAAAAAAAAAAA/sprints"));
    same(
        "conflict-sprint-closed",
        api.put(team + "/sprints/" + s12 + "/feelings", "{\"pseudo\":\"Alice\",\"note\":3}"));
    same(
        "conflict-label-of-closed-sprint",
        api.post(team + "/sprints", "{\"label\":\"sprint 11\"}"));
  }

  private void same(String example, TeamApi.Reply reply) throws Exception {
    JsonNode expected = json.readTree(ContractExamples.read("problem", example));
    reply.expect(expected.get("status").asInt(), null);
    JsonNode actual = reply.json();
    for (String field : new String[] {"type", "title", "status", "detail"}) {
      assertThat(actual.get(field)).as(example + " " + field).isEqualTo(expected.get(field));
    }
    assertThat(actual.get("instance").asString()).startsWith("/api/teams/");
  }
}
