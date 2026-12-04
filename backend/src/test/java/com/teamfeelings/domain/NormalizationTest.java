package com.teamfeelings.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class NormalizationTest {

  @Test
  @DisplayName("null devient le texte vide")
  void nullIsEmpty() {
    assertThat(Normalization.clean(null)).isEmpty();
    assertThat(Normalization.key(null)).isEmpty();
  }

  @Test
  @DisplayName("les espaces de début et de fin sont retirés, pas ceux du milieu")
  void trimsOnlyEnds() {
    assertThat(Normalization.clean("  Sprint 12 \t\n")).isEqualTo("Sprint 12");
    assertThat(Normalization.clean("  Équipe　﻿")).isEqualTo("Équipe");
    assertThat(Normalization.clean(" \r\u000B\f ")).isEmpty();
  }

  @Test
  @DisplayName("le texte saisi garde sa casse et ses accents")
  void cleanKeepsCaseAndAccents() {
    assertThat(Normalization.clean(" Élodie ")).isEqualTo("Élodie");
  }

  @ParameterizedTest(name = "« {0} » et « {1} » ont la même clé")
  @CsvSource(
      delimiter = '|',
      value = {
        "Licorne|licorne",
        "  Licorne  |LICORNE",
        "Élodie|élodie",
        "ÇA VA|ça va",
        "Œuvre|œuvre",
        "Sprint 11|sprint 11 "
      })
  void sameKey(String a, String b) {
    assertThat(Normalization.key(a)).isEqualTo(Normalization.key(b));
  }

  @ParameterizedTest(name = "« {0} » et « {1} » ont des clés différentes")
  @CsvSource(
      delimiter = '|',
      value = {"Élodie|Elodie", "Sprint 11|Sprint  11", "café|cafe"})
  void accentsAndInnerSpacesMatter(String a, String b) {
    assertThat(Normalization.key(a)).isNotEqualTo(Normalization.key(b));
  }

  @Test
  @DisplayName("la clé est en minuscules françaises, sans règle turque")
  void frenchLowercase() {
    assertThat(Normalization.key("ÉQUIPE I")).isEqualTo("équipe i");
  }
}
