package com.teamfeelings.adapter.in.ws;

import com.teamfeelings.application.TeamNotifier;
import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import tools.jackson.databind.json.JsonMapper;

/**
 * Connexions ouvertes, par équipe, et diffusion (design D4) : {@code teamChanged} après chaque
 * écriture validée, {@code tick} toutes les 5 secondes à toutes les connexions. Les envois passent
 * par un décorateur qui sérialise les écritures concurrentes sur une même connexion et ferme une
 * connexion trop lente.
 */
@Component
public class TeamSocketBroadcaster implements TeamNotifier, DisposableBean {

  private static final Logger LOG = LoggerFactory.getLogger(TeamSocketBroadcaster.class);
  private static final int SEND_TIME_LIMIT_MS = 5_000;
  private static final int BUFFER_SIZE_LIMIT = 64 * 1024;

  private final JsonMapper json;
  private final Map<String, Set<WebSocketSession>> byTeam = new ConcurrentHashMap<>();
  private final ScheduledExecutorService ticks =
      Executors.newSingleThreadScheduledExecutor(Thread.ofVirtual().name("ws-tick").factory());
  private final TextMessage tick;

  public TeamSocketBroadcaster(
      JsonMapper json, @Value("${team-feelings.ws-tick:5s}") Duration tickInterval) {
    this.json = json;
    this.tick = text(TeamSocketMessages.Tick.INSTANCE);
    long millis = tickInterval.toMillis();
    ticks.scheduleAtFixedRate(this::sendTicks, millis, millis, TimeUnit.MILLISECONDS);
  }

  /** Rattache une connexion ouverte à son équipe ; renvoie la connexion à utiliser pour écrire. */
  WebSocketSession register(String teamId, WebSocketSession session) {
    WebSocketSession concurrent =
        new ConcurrentWebSocketSessionDecorator(session, SEND_TIME_LIMIT_MS, BUFFER_SIZE_LIMIT);
    byTeam.computeIfAbsent(teamId, id -> ConcurrentHashMap.newKeySet()).add(concurrent);
    return concurrent;
  }

  void unregister(String teamId, String sessionId) {
    byTeam.computeIfPresent(
        teamId,
        (id, sessions) -> {
          sessions.removeIf(s -> s.getId().equals(sessionId));
          return sessions.isEmpty() ? null : sessions;
        });
  }

  /** Envoie {@code teamChanged} à une seule connexion (révision initiale, à l'ouverture). */
  void sendRevision(WebSocketSession session, long revision) {
    send(session, text(new TeamSocketMessages.TeamChanged(revision)));
  }

  @Override
  public void teamChanged(String teamId, long revision) {
    Set<WebSocketSession> sessions = byTeam.get(teamId);
    if (sessions == null) {
      return;
    }
    TextMessage message = text(new TeamSocketMessages.TeamChanged(revision));
    sessions.forEach(session -> send(session, message));
  }

  void sendTicks() {
    byTeam.values().forEach(sessions -> sessions.forEach(session -> send(session, tick)));
  }

  int connectionCount(String teamId) {
    Set<WebSocketSession> sessions = byTeam.get(teamId);
    return sessions == null ? 0 : sessions.size();
  }

  private static void send(WebSocketSession session, TextMessage message) {
    if (!session.isOpen()) {
      return;
    }
    try {
      session.sendMessage(message);
    } catch (IOException | RuntimeException e) {
      // Connexion lente ou rompue : elle est fermée, le client se reconnectera et relira sa vue.
      LOG.debug("WebSocket send failed, closing the connection", e);
      try {
        session.close(CloseStatus.SESSION_NOT_RELIABLE);
      } catch (IOException ignored) {
        // Déjà fermée.
      }
    }
  }

  private TextMessage text(Object message) {
    return new TextMessage(json.writeValueAsString(message));
  }

  @Override
  public void destroy() {
    ticks.shutdownNow();
  }
}
