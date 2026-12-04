package com.teamfeelings.domain;

/**
 * Conversion linéaire d'une note d'une échelle à une autre, en conservant les extrêmes (1 → 1,
 * maximum → maximum). Exemple : 4 sur 5 → 7,75 sur 10. Même calcul que {@code convertNote} du
 * prototype.
 */
public final class ScaleConversion {

  private ScaleConversion() {}

  public static double convert(int note, int fromScale, int toScale) {
    if (fromScale == toScale) {
      return note;
    }
    return 1 + (double) (note - 1) * (toScale - 1) / (fromScale - 1);
  }

  /** Note entière la plus proche, arrondie au demi supérieur et bornée à 1..échelle. */
  public static int nearest(double value, int scale) {
    return (int) Math.min(scale, Math.max(1, Math.round(value)));
  }
}
