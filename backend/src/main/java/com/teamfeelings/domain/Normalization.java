package com.teamfeelings.domain;

import java.util.Locale;

/**
 * Nettoyage et clé de comparaison des textes saisis, comme {@code clean} et {@code normalize} du
 * prototype : espaces de début et de fin retirés (espaces insécables compris, comme {@code
 * String.prototype.trim}), puis minuscules en locale française pour la clé.
 */
public final class Normalization {

  private Normalization() {}

  /** Le texte sans espaces de début et de fin ; {@code null} devient le texte vide. */
  public static String clean(String value) {
    if (value == null) {
      return "";
    }
    int start = 0;
    int end = value.length();
    while (start < end && isSpace(value.charAt(start))) {
      start++;
    }
    while (end > start && isSpace(value.charAt(end - 1))) {
      end--;
    }
    return value.substring(start, end);
  }

  /** Clé de comparaison : insensible à la casse et aux espaces de début et de fin. */
  public static String key(String value) {
    return clean(value).toLowerCase(Locale.FRENCH);
  }

  /** Les blancs retirés par {@code String.prototype.trim} : espaces, fins de ligne, BOM. */
  private static boolean isSpace(char c) {
    return c == '\t'
        || c == '\n'
        || c == '\u000B'
        || c == '\f'
        || c == '\r'
        || c == '\uFEFF'
        || Character.isSpaceChar(c);
  }
}
