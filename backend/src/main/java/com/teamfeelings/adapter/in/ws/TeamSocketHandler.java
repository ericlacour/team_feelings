package com.teamfeelings.adapter.in.ws;

import com.teamfeelings.application.TeamQueries;
import com.teamfeelings.domain.DomainException;
import java.io.IOException;
import java.net.URI;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/**
 * {@code /ws/teams/{teamId}} : à l'ouverture, vérifie l'équipe (fermeture {@code 4404} si elle est
 * inconnue, le client ne se reconnecte pas), rattache la connexion, puis envoie {@code teamChanged}
 * avec la révision courante. Le client n'écrit jamais : ses messages sont ignorés.
 */
@Component
public class TeamSocketHandler extends TextWebSocketHandler {

  /** Équipe inconnue : code de fermeture applicatif du contrat. */
  static final CloseStatus UNKNOWN_TEAM = new CloseStatus(4404, "Equipe inconnue");

  static final String PREFIX = "/ws/teams/";

  private final TeamQueries queries;
  private final TeamSocketBroadcaster broadcaster;
  private final Map<String, String> teamOfSession = new ConcurrentHashMap<>();

  public TeamSocketHandler(TeamQueries queries, TeamSocketBroadcaster broadcaster) {
    this.queries = queries;
    this.broadcaster = broadcaster;
  }

  @Override
  public void afterConnectionEstablished(WebSocketSession session) throws IOException {
    String teamId = teamId(session.getUri());
    try {
      // Rattachée avant la lecture de la révision : aucune écriture ne peut passer inaperçue.
      WebSocketSession concurrent = broadcaster.register(teamId, session);
      teamOfSession.put(session.getId(), teamId);
      broadcaster.sendRevision(concurrent, queries.currentRevision(teamId));
    } catch (DomainException unknown) {
      forget(session);
      session.close(UNKNOWN_TEAM);
    }
  }

  @Override
  protected void handleTextMessage(WebSocketSession session, TextMessage message) {
    // Aucun message entrant n'est prévu : toutes les écritures passent par REST.
  }

  @Override
  public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
    forget(session);
  }

  @Override
  public void handleTransportError(WebSocketSession session, Throwable exception) {
    forget(session);
  }

  private void forget(WebSocketSession session) {
    String teamId = teamOfSession.remove(session.getId());
    if (teamId != null) {
      broadcaster.unregister(teamId, session.getId());
    }
  }

  private static String teamId(URI uri) {
    String path = uri == null ? "" : uri.getPath();
    return path.startsWith(PREFIX) ? path.substring(PREFIX.length()) : "";
  }
}
