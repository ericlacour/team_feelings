package com.teamfeelings.domain;

import java.util.List;

/** Erreur métier : son message est destiné à être affiché tel quel. */
public final class DomainException extends RuntimeException {

  private static final long serialVersionUID = 1L;

  private final Problem problem;
  private final transient List<Object> args;

  DomainException(Problem problem, String message, List<Object> args) {
    super(message);
    this.problem = problem;
    this.args = args;
  }

  public Problem problem() {
    return problem;
  }

  /** Les valeurs insérées dans le message (libellé, échelle), dans l'ordre. */
  public List<Object> args() {
    return args;
  }
}
