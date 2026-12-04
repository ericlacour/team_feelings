package com.teamfeelings.application;

import com.teamfeelings.domain.Sprint;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Port de persistance des sprints. */
public interface SprintRepository {

  Optional<Sprint> find(String teamId, long sprintId);

  Optional<Sprint> findByLabelKey(String teamId, String labelKey);

  /** Crée un sprint ouvert et renvoie son identifiant. */
  long insert(String teamId, String label, String labelKey, Instant openedAt);

  void close(long sprintId, Instant closedAt);

  void updateComment(long sprintId, String comment);

  /** Sprints de l'équipe, du plus récemment ouvert au plus ancien. */
  List<Sprint> listByTeam(String teamId);
}
