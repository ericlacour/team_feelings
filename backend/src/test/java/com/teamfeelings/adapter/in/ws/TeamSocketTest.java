package com.teamfeelings.adapter.in.ws;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.teamfeelings.ContractSchemas;
import com.teamfeelings.PostgresTestBase;
import com.teamfeelings.application.TeamCommands;
import java.net.http.WebSocketHandshakeException;
import java.util.UUID;
import java.util.concurrent.CompletionException;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Canal {@code /ws/teams/{teamId}} avec un vrai client WebSocket (design D4). */
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "team-feelings.allowed-origins=http://localhost:4200",
      "team-feelings.ws-tick=300ms"
    })
class TeamSocketTest extends PostgresTestBase {

  private static final String ORIGIN = "http://localhost:4200";
  private static final JsonMapper JSON = JsonMapper.builder().build();

  @LocalServerPort int port;
  @Autowired TeamCommands commands;
  @Autowired TeamSocketBroadcaster broadcaster;

  private String newTeam(String prefix) {
    return commands.joinTeam(prefix + " " + UUID.randomUUID().toString().substring(0, 8)).teamId();
  }

  private SocketClient connect(String teamId) {
    return SocketClient.connect(port, "/ws/teams/" + teamId, ORIGIN);
  }

  private static JsonNode teamChanged(String message, String schema) {
    assertThat(message).as("message attendu").isNotNull();
    assertThat(ContractSchemas.validate(schema, message)).as(message).isEmpty();
    return JSON.readTree(message);
  }

  @Test
  @DisplayName("À l'ouverture : teamChanged avec la révision courante")
  void initialRevision() throws Exception {
    String team = newTeam("Licorne");
    commands.setScale(team, 7);
    commands.setScale(team, 8);
    SocketClient client = connect(team);
    try {
      assertThat(teamChanged(client.nextNonTick(2000), "team-changed").get("revision").asLong())
          .isEqualTo(2);
    } finally {
      client.close();
    }
  }

  @Test
  @DisplayName("Écrans d'une autre équipe : seules les connexions de l'équipe sont prévenues")
  void onlyTheTeamIsNotified() throws Exception {
    String licorne = newTeam("Licorne");
    String dragon = newTeam("Dragon");
    SocketClient alice = connect(licorne);
    SocketClient bob = connect(licorne);
    SocketClient other = connect(dragon);
    try {
      teamChanged(alice.nextNonTick(2000), "team-changed");
      teamChanged(bob.nextNonTick(2000), "team-changed");
      teamChanged(other.nextNonTick(2000), "team-changed");

      commands.openSprint(licorne, "Sprint 12");

      assertThat(teamChanged(alice.nextNonTick(2000), "team-changed").get("revision").asLong())
          .isEqualTo(1);
      assertThat(teamChanged(bob.nextNonTick(2000), "team-changed").get("revision").asLong())
          .isEqualTo(1);
      assertThat(other.nextNonTick(700)).isNull();
    } finally {
      alice.close();
      bob.close();
      other.close();
    }
  }

  @Test
  @DisplayName("Aucune notification pour une écriture refusée")
  void noNotificationForARefusedWrite() throws Exception {
    String team = newTeam("Refus");
    SocketClient client = connect(team);
    try {
      teamChanged(client.nextNonTick(2000), "team-changed");
      assertThatThrownBy(() -> commands.setScale(team, 42));
      assertThatThrownBy(() -> commands.closeSprint(team));
      assertThat(client.nextNonTick(700)).isNull();
    } finally {
      client.close();
    }
  }

  @Test
  @DisplayName("tick régulier, conforme au contrat")
  void ticks() throws Exception {
    String team = newTeam("Tick");
    SocketClient client = connect(team);
    try {
      teamChanged(client.nextNonTick(2000), "team-changed");
      String tick = client.next(2000);
      assertThat(ContractSchemas.validate("tick", tick)).as(tick).isEmpty();
    } finally {
      client.close();
    }
  }

  @Test
  @DisplayName("Équipe inconnue : fermeture 4404")
  void unknownTeam() throws Exception {
    SocketClient client = connect("AAAAAAAAAAAAAAAAAAAAAA");
    assertThat(client.closeCode.get(5, TimeUnit.SECONDS)).isEqualTo(4404);
    assertThat(client.nextNonTick(200)).isNull();
  }

  @Test
  @DisplayName("Origine inconnue : poignée de main refusée")
  void unknownOrigin() {
    String team = newTeam("Origine");
    assertThatThrownBy(() -> SocketClient.connect(port, "/ws/teams/" + team, "https://evil.test"))
        .isInstanceOf(CompletionException.class)
        .hasCauseInstanceOf(WebSocketHandshakeException.class);
  }

  @Test
  @DisplayName("Message entrant de plus de 16 Ko : fermeture 1009 ; la connexion est oubliée")
  void tooLargeMessage() throws Exception {
    String team = newTeam("Taille");
    SocketClient client = connect(team);
    teamChanged(client.nextNonTick(2000), "team-changed");
    client.socket.sendText("x".repeat(16 * 1024 + 1), true).join();
    assertThat(client.closeCode.get(5, TimeUnit.SECONDS)).isEqualTo(1009);
    long deadline = System.currentTimeMillis() + 3000;
    while (broadcaster.connectionCount(team) > 0 && System.currentTimeMillis() < deadline) {
      Thread.onSpinWait();
    }
    assertThat(broadcaster.connectionCount(team)).isZero();
  }

  @Test
  @DisplayName("Un petit message entrant est ignoré, la connexion reste ouverte")
  void incomingMessageIgnored() throws Exception {
    String team = newTeam("Ignore");
    SocketClient client = connect(team);
    try {
      teamChanged(client.nextNonTick(2000), "team-changed");
      client.socket.sendText("{\"type\":\"hello\"}", true).join();
      commands.setScale(team, 6);
      assertThat(teamChanged(client.nextNonTick(2000), "team-changed").get("revision").asLong())
          .isEqualTo(1);
      assertThat(client.closeCode).isNotDone();
    } finally {
      client.close();
    }
  }
}
