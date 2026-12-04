package com.teamfeelings.domain;

/** Erreur métier : son message est destiné à être affiché tel quel. */
public final class DomainException extends RuntimeException {

  private static final long serialVersionUID = 1L;

  private final Problem problem;

  DomainException(Problem problem, String message) {
    super(message);
    this.problem = problem;
  }

  public Problem problem() {
    return problem;
  }
}
