package com.teamfeelings.config;

import java.time.Clock;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** CORS restreint à {@code ALLOWED_ORIGINS} (aucune origine par défaut) et horloge. */
@Configuration
@EnableConfigurationProperties(AllowedOrigins.class)
public class WebConfig implements WebMvcConfigurer {

  private final AllowedOrigins allowedOrigins;

  public WebConfig(AllowedOrigins allowedOrigins) {
    this.allowedOrigins = allowedOrigins;
  }

  @Override
  public void addCorsMappings(CorsRegistry registry) {
    registry
        .addMapping("/api/**")
        .allowedOrigins(allowedOrigins.asArray())
        .allowedMethods("GET", "POST", "PUT")
        .allowedHeaders("Content-Type");
  }

  /** Toute lecture de l'heure passe par cette horloge, en UTC. */
  @Bean
  public Clock clock() {
    return Clock.systemUTC();
  }
}
