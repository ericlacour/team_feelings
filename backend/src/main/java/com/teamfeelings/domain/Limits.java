package com.teamfeelings.domain;

/** Bornes métier, identiques à celles du prototype ({@code web/store.js}). */
public final class Limits {

  public static final int SCALE_MIN = 3;
  public static final int SCALE_MAX = 10;
  public static final int DEFAULT_SCALE = 5;
  public static final int NAME_MAX = 40;
  public static final int SPRINT_LABEL_MAX = 30;
  public static final int COMMENT_MAX = 200;

  /** Nombre de votes à partir duquel les résultats chiffrés d'un sprint sont visibles. */
  public static final int ANONYMITY_MIN = 3;

  private Limits() {}
}
