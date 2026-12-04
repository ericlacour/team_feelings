package com.teamfeelings.domain;

import java.time.Instant;

/** Un sprint d'une équipe. Il est clos dès que {@code closedAt} est renseigné, définitivement. */
public record Sprint(
    long sprintId, String label, String comment, Instant openedAt, Instant closedAt) {

  public boolean closed() {
    return closedAt != null;
  }
}
