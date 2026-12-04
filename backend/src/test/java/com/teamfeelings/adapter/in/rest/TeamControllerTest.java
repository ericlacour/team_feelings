package com.teamfeelings.adapter.in.rest;

import static com.teamfeelings.adapter.in.rest.TeamApi.str;
import static org.assertj.core.api.Assertions.assertThat;

import com.teamfeelings.PostgresTestBase;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/** Routes REST de D1 : succès, 400, 404, 409, corps illisible et champ hors contrat. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class TeamControllerTest extends PostgresTestBase {

  private static final String UNKNOWN = "/api/teams/AAAAAAAAAAAAAAAAAAAAAA";

  @LocalServerPort int port;

  private TeamApi api;
  private String name;
  private String team;

  @BeforeEach
  void join() {
    api = new TeamApi(port);
    name = "Licorne " + UUID.randomUUID().toString().substring(0, 8);
    team =
        "/api/teams/"
            + api.put("/api/teams", "{\"name\":" + str(name) + "}")
                .expect(200, "team")
                .json()
                .get("teamId")
                .asString();
  }

  private long openSprint(String label) {
    return api.post(team + "/sprints", "{\"label\":" + str(label) + "}")
        .expect(200, "open-sprint-response")
        .json()
        .get("sprintId")
        .asLong();
  }

  private static String q(String value) {
    return URLEncoder.encode(value, StandardCharsets.UTF_8);
  }

  @Test
  void joinTeam() {
    var again =
        api.put(
                "/api/teams",
                "{\"name\":" + str("  " + name.toUpperCase(java.util.Locale.ROOT) + " ") + "}")
            .expect(200, "team");
    assertThat(team).endsWith(again.json().get("teamId").asString());
    assertThat(again.json().get("name").asString()).isEqualTo(name);
    assertThat(again.json().get("scale").asInt()).isEqualTo(5);
    assertThat(api.put("/api/teams", "{\"name\":\"  \"}").expect(400, null).detail())
        .isEqualTo("Le nom d'équipe est obligatoire.");
    assertThat(
            api.put("/api/teams", "{\"name\":" + str("x".repeat(41)) + "}")
                .expect(400, null)
                .detail())
        .isEqualTo("Le nom d'équipe ne doit pas dépasser 40 caractères.");
    api.put("/api/teams", "{}").expect(400, null);
    api.put("/api/teams", "{\"name\":42}").expect(400, null);
    api.put("/api/teams", "{\"name\":\"A\",\"role\":\"animateur\"}").expect(400, null);
    assertThat(api.put("/api/teams", "{\"name\":").expect(400, null).detail())
        .isEqualTo("Le corps de la requête est illisible : rechargez la page, puis réessayez.");
  }

  @Test
  void getTeamState() {
    var empty = api.get(team + "/state?pseudo=Alice").expect(200, "team-state").json();
    assertThat(empty.get("sprint").isNull()).isTrue();
    long sprint = openSprint("Sprint 12");
    api.put(team + "/sprints/" + sprint + "/feelings", "{\"pseudo\":\"Alice\",\"note\":4}")
        .expect(200, "feeling");
    var state = api.get(team + "/state?pseudo=" + q(" alice ")).expect(200, "team-state").json();
    assertThat(state.get("sprint").get("label").asString()).isEqualTo("Sprint 12");
    assertThat(state.get("sprint").get("myFeeling").get("note").asInt()).isEqualTo(4);
    api.get(team + "/state").expect(400, null);
    assertThat(api.get(UNKNOWN + "/state?pseudo=Alice").expect(404, null).detail())
        .isEqualTo("Cette équipe n'existe pas : reconnectez-vous.");
    api.get("/api/teams/court/state?pseudo=Alice").expect(404, null);
  }

  @Test
  void setScale() {
    assertThat(
            api.put(team + "/scale", "{\"scale\":10}")
                .expect(200, "team")
                .json()
                .get("scale")
                .asInt())
        .isEqualTo(10);
    for (String bad : new String[] {"2", "11", "null"}) {
      assertThat(api.put(team + "/scale", "{\"scale\":" + bad + "}").expect(400, null).detail())
          .isEqualTo("L'échelle doit être un nombre entier compris entre 3 et 10.");
    }
    for (String unreadable : new String[] {"\"5\"", "4.5", "true"}) {
      assertThat(
              api.put(team + "/scale", "{\"scale\":" + unreadable + "}").expect(400, null).detail())
          .isEqualTo("Le corps de la requête est illisible : rechargez la page, puis réessayez.");
    }
    api.put(team + "/scale", "{\"scale\":5,\"max\":5}").expect(400, null);
    api.put(UNKNOWN + "/scale", "{\"scale\":5}").expect(404, null);
  }

  @Test
  void openAndListSprints() {
    assertThat(api.get(team + "/sprints").expect(200, "sprint-list").json().size()).isZero();
    var first =
        api.post(team + "/sprints", "{\"label\":\"Sprint 11\"}")
            .expect(200, "open-sprint-response")
            .json();
    assertThat(first.get("closed").isNull()).isTrue();
    var second =
        api.post(team + "/sprints", "{\"label\":\" Sprint 12 \"}")
            .expect(200, "open-sprint-response")
            .json();
    assertThat(second.get("label").asString()).isEqualTo("Sprint 12");
    assertThat(second.get("closed").asString()).isEqualTo("Sprint 11");
    var same =
        api.post(team + "/sprints", "{\"label\":\"sprint 12\"}")
            .expect(200, "open-sprint-response")
            .json();
    assertThat(same.get("sprintId").asLong()).isEqualTo(second.get("sprintId").asLong());
    assertThat(api.post(team + "/sprints", "{\"label\":\"sprint 11\"}").expect(409, null).detail())
        .isEqualTo(
            "Le sprint « Sprint 11 » existe déjà et il est clos : choisissez un autre libellé.");
    assertThat(api.post(team + "/sprints", "{\"label\":\"\"}").expect(400, null).detail())
        .isEqualTo("Le libellé du sprint est obligatoire.");
    assertThat(
            api.post(team + "/sprints", "{\"label\":" + str("x".repeat(31)) + "}")
                .expect(400, null)
                .detail())
        .isEqualTo("Le libellé du sprint ne doit pas dépasser 30 caractères.");
    api.post(team + "/sprints", "{\"label\":\"S\",\"x\":1}").expect(400, null);
    api.post(UNKNOWN + "/sprints", "{\"label\":\"S\"}").expect(404, null);
    api.get(UNKNOWN + "/sprints").expect(404, null);

    var list = api.get(team + "/sprints").expect(200, "sprint-list").json();
    assertThat(list.get(0).get("label").asString()).isEqualTo("Sprint 12");
    assertThat(list.get(0).get("current").asBoolean()).isTrue();
    assertThat(list.get(0).get("closed").asBoolean()).isFalse();
    assertThat(list.get(1).get("closed").asBoolean()).isTrue();
  }

  @Test
  void closeSprint() {
    assertThat(api.post(team + "/sprints/current/close", null).expect(409, null).detail())
        .isEqualTo("Aucun sprint n'est ouvert.");
    long sprint = openSprint("Sprint 12");
    api.put(team + "/sprints/" + sprint + "/feelings", "{\"pseudo\":\"Alice\",\"note\":4}")
        .expect(200, "feeling");
    var closed =
        api.post(team + "/sprints/current/close", null).expect(200, "close-sprint-response").json();
    assertThat(closed.get("label").asString()).isEqualTo("Sprint 12");
    assertThat(closed.get("votes").asInt()).isEqualTo(1);
    assertThat(api.post(team + "/sprints/current/close", null).expect(409, null).detail())
        .isEqualTo("Le sprint « Sprint 12 » est déjà clos.");
    api.post(UNKNOWN + "/sprints/current/close", null).expect(404, null);
  }

  @Test
  void setComment() {
    long sprint = openSprint("Sprint 12");
    var saved =
        api.put(team + "/sprints/" + sprint + "/comment", "{\"comment\":\" Bonne livraison \"}")
            .expect(200, "comment-response")
            .json();
    assertThat(saved.get("comment").asString()).isEqualTo("Bonne livraison");
    assertThat(
            api.put(
                    team + "/sprints/" + sprint + "/comment",
                    "{\"comment\":" + str("c".repeat(201)) + "}")
                .expect(400, null)
                .detail())
        .isEqualTo("Le commentaire ne doit pas dépasser 200 caractères.");
    assertThat(
            api.put(team + "/sprints/999999999/comment", "{\"comment\":\"x\"}")
                .expect(404, null)
                .detail())
        .isEqualTo("Ce sprint n'existe pas.");
    api.put(team + "/sprints/abc/comment", "{\"comment\":\"x\"}").expect(400, null);
    api.put(team + "/sprints/" + sprint + "/comment", "{\"comment\":null,\"y\":1}")
        .expect(400, null);
  }

  @Test
  void saveFeeling() {
    assertThat(
            api.put(team + "/sprints/1/feelings", "{\"pseudo\":\"Alice\",\"note\":3}")
                .expect(409, null)
                .detail())
        .isEqualTo("Aucun sprint n'est ouvert : attendez que l'animateur ouvre le sprint.");
    long sprint = openSprint("Sprint 12");
    String path = team + "/sprints/" + sprint + "/feelings";
    var feeling =
        api.put(path, "{\"pseudo\":\" Alice \",\"note\":4}").expect(200, "feeling").json();
    assertThat(feeling.get("pseudo").asString()).isEqualTo("Alice");
    assertThat(feeling.get("scale").asInt()).isEqualTo(5);
    assertThat(api.put(path, "{\"pseudo\":\"Bob\",\"note\":null}").expect(400, null).detail())
        .isEqualTo("Choisissez une note avant de valider.");
    assertThat(api.put(path, "{\"pseudo\":\"Bob\",\"note\":6}").expect(400, null).detail())
        .isEqualTo("La note doit être un nombre entier compris entre 1 et 5.");
    assertThat(api.put(path, "{\"pseudo\":\"\",\"note\":3}").expect(400, null).detail())
        .isEqualTo("Le pseudo est obligatoire.");
    assertThat(
            api.put(path, "{\"pseudo\":" + str("p".repeat(41)) + ",\"note\":3}")
                .expect(400, null)
                .detail())
        .isEqualTo("Le pseudo ne doit pas dépasser 40 caractères.");
    api.put(path, "{\"pseudo\":\"Bob\",\"note\":\"3\"}").expect(400, null);
    api.put(path, "{\"pseudo\":\"Bob\",\"note\":3.5}").expect(400, null);
    api.post(team + "/sprints/current/close", null).expect(200, "close-sprint-response");
    assertThat(api.put(path, "{\"pseudo\":\"Alice\",\"note\":5}").expect(409, null).detail())
        .isEqualTo("Le sprint « Sprint 12 » est clos : les votes ne sont plus modifiables.");
    api.put(UNKNOWN + "/sprints/" + sprint + "/feelings", "{\"pseudo\":\"A\",\"note\":3}")
        .expect(404, null);
  }

  @Test
  void getSprintResults() {
    long sprint = openSprint("Sprint 12");
    for (String pseudo : new String[] {"Bob", "alice", "Carole"}) {
      api.put(
              team + "/sprints/" + sprint + "/feelings",
              "{\"pseudo\":\"" + pseudo + "\",\"note\":4}")
          .expect(200, "feeling");
    }
    var open =
        api.get(team + "/sprints/" + sprint + "/results").expect(200, "sprint-results").json();
    assertThat(open.get("votes").asInt()).isEqualTo(3);
    assertThat(open.get("average").isNull()).isTrue();
    assertThat(open.get("voters").toString()).isEqualTo("[\"alice\",\"Bob\",\"Carole\"]");
    api.post(team + "/sprints/current/close", null).expect(200, "close-sprint-response");
    var closed =
        api.get(team + "/sprints/" + sprint + "/results").expect(200, "sprint-results").json();
    assertThat(closed.get("average").asDouble()).isEqualTo(4.0);
    assertThat(closed.get("distribution").toString()).isEqualTo("[0,0,0,3,0]");
    api.get(team + "/sprints/999999999/results").expect(404, null);
    api.get(UNKNOWN + "/sprints/" + sprint + "/results").expect(404, null);
  }
}
