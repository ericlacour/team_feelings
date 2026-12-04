package com.teamfeelings.application;

import com.teamfeelings.domain.Team;
import java.time.Instant;
import java.util.Optional;

/** Port de persistance des équipes. */
public interface TeamRepository {

  Optional<Team> find(String teamId);

  /** L'équipe, verrouillée jusqu'à la fin de la transaction en cours ({@code FOR UPDATE}). */
  Optional<Team> lock(String teamId);

  Optional<Team> findByNameKey(String nameKey);

  /**
   * Crée l'équipe si aucune n'a déjà cette clé de nom.
   *
   * @return {@code false} si une équipe de même clé existe déjà (création concurrente)
   */
  boolean insertIfAbsent(String teamId, String name, String nameKey, int scale, Instant createdAt);

  void updateScale(String teamId, int scale);

  void updateCurrentSprint(String teamId, long sprintId);

  /** Incrémente la révision de l'équipe et renvoie la nouvelle valeur. */
  long bumpRevision(String teamId);
}
