package com.teamfeelings.application;

import com.teamfeelings.domain.Feeling;
import java.util.List;
import java.util.Optional;

/** Port de persistance des ressentis. */
public interface FeelingRepository {

  /** Enregistre le ressenti, en remplaçant celui de même clé de pseudo pour ce sprint. */
  void upsert(long sprintId, String pseudoKey, Feeling feeling);

  Optional<Feeling> find(long sprintId, String pseudoKey);

  List<Feeling> listBySprint(long sprintId);

  int count(long sprintId);
}
