package com.teamfeelings.config;

import com.teamfeelings.adapter.in.ws.TeamSocketHandler;
import jakarta.servlet.ServletContext;
import jakarta.websocket.server.ServerContainer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.unit.DataSize;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;

/**
 * WebSocket brut (design D4), sans STOMP ni SockJS, ouvert aux seules origines de {@code
 * ALLOWED_ORIGINS}.
 */
@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

  private final TeamSocketHandler handler;
  private final AllowedOrigins allowedOrigins;

  public WebSocketConfig(TeamSocketHandler handler, AllowedOrigins allowedOrigins) {
    this.handler = handler;
    this.allowedOrigins = allowedOrigins;
  }

  /**
   * Message entrant de 16 Ko au plus : au-delà, le conteneur ferme la connexion en {@code 1009} et
   * le client se reconnecte. Sans conteneur WebSocket (contexte sans serveur), rien à régler.
   */
  @Bean
  public static ServletServerContainerFactoryBean webSocketContainer(
      @Value("${team-feelings.max-ws-message:16KB}") DataSize maxWsMessage) {
    ServletServerContainerFactoryBean container = new OptionalServerContainerFactoryBean();
    container.setMaxTextMessageBufferSize((int) maxWsMessage.toBytes());
    container.setMaxBinaryMessageBufferSize((int) maxWsMessage.toBytes());
    return container;
  }

  /** Ne règle le conteneur WebSocket que s'il existe. */
  private static final class OptionalServerContainerFactoryBean
      extends ServletServerContainerFactoryBean {

    private boolean hasContainer;

    @Override
    public void setServletContext(ServletContext servletContext) {
      super.setServletContext(servletContext);
      hasContainer = servletContext.getAttribute(ServerContainer.class.getName()) != null;
    }

    @Override
    public void afterPropertiesSet() {
      if (hasContainer) {
        super.afterPropertiesSet();
      }
    }
  }

  @Override
  public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
    registry.addHandler(handler, "/ws/teams/{teamId}").setAllowedOrigins(allowedOrigins.asArray());
  }
}
