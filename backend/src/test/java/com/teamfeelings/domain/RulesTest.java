package com.teamfeelings.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Règles de saisie : un test par scénario de règle des specs, avec les messages de store.js. */
class RulesTest {

  private static void refused(Runnable action, Problem problem, String message) {
    assertThatThrownBy(action::run)
        .isInstanceOfSatisfying(
            DomainException.class, e -> assertThat(e.problem()).isEqualTo(problem))
        .hasMessage(message);
  }

  @Nested
  @DisplayName("connexion")
  class Connexion {

    @Test
    @DisplayName("Connexion réussie : pseudo « Alice », équipe « Licorne »")
    void success() {
      assertThat(Rules.pseudo("Alice")).isEqualTo("Alice");
      assertThat(Rules.teamName(" Licorne ")).isEqualTo("Licorne");
    }

    @ParameterizedTest(name = "Pseudo manquant : « {0} »")
    @NullSource
    @ValueSource(strings = {"", "   ", "\t "})
    void pseudoMissing(String pseudo) {
      refused(() -> Rules.pseudo(pseudo), Problem.PSEUDO_REQUIRED, "Le pseudo est obligatoire.");
    }

    @ParameterizedTest(name = "Équipe manquante : « {0} »")
    @NullSource
    @ValueSource(strings = {"", "  "})
    void teamMissing(String team) {
      refused(
          () -> Rules.teamName(team),
          Problem.TEAM_NAME_REQUIRED,
          "Le nom d'équipe est obligatoire.");
    }

    @Test
    @DisplayName("Pseudo ou équipe trop long : 41 caractères refusés, 40 acceptés")
    void tooLong() {
      String forty = "a".repeat(40);
      assertThat(Rules.pseudo(forty)).isEqualTo(forty);
      assertThat(Rules.teamName("  " + forty + "  ")).isEqualTo(forty);
      refused(
          () -> Rules.pseudo(forty + "b"),
          Problem.PSEUDO_TOO_LONG,
          "Le pseudo ne doit pas dépasser 40 caractères.");
      refused(
          () -> Rules.teamName(forty + "b"),
          Problem.TEAM_NAME_TOO_LONG,
          "Le nom d'équipe ne doit pas dépasser 40 caractères.");
    }

    @Test
    @DisplayName("Équipe existante avec une casse différente : même clé")
    void teamCaseInsensitive() {
      assertThat(Normalization.key(Rules.teamName("licorne")))
          .isEqualTo(Normalization.key(Rules.teamName("Licorne")));
    }
  }

  @Nested
  @DisplayName("pilotage-sprint")
  class Pilotage {

    @ParameterizedTest(name = "Modification valide de l'échelle : {0}")
    @ValueSource(ints = {3, 5, 10})
    void validScale(int scale) {
      assertThat(Rules.scale(scale)).isEqualTo(scale);
    }

    @ParameterizedTest(name = "Valeur hors bornes : {0}")
    @NullSource
    @ValueSource(ints = {2, 11, 0, -1})
    void scaleOutOfRange(Integer scale) {
      refused(
          () -> Rules.scale(scale),
          Problem.SCALE_OUT_OF_RANGE,
          "L'échelle doit être un nombre entier compris entre 3 et 10.");
    }

    @ParameterizedTest(name = "Libellé vide : « {0} »")
    @NullSource
    @ValueSource(strings = {"", "   "})
    void emptyLabel(String label) {
      refused(
          () -> Rules.sprintLabel(label),
          Problem.SPRINT_LABEL_REQUIRED,
          "Le libellé du sprint est obligatoire.");
    }

    @Test
    @DisplayName("Libellé de 30 caractères : accepté complet")
    void thirtyChars() {
      String label = "Sprint 12 — " + "x".repeat(18);
      assertThat(label).hasSize(30);
      assertThat(Rules.sprintLabel(" " + label + " ")).isEqualTo(label);
    }

    @Test
    @DisplayName("Libellé trop long : 31 caractères refusés")
    void labelTooLong() {
      refused(
          () -> Rules.sprintLabel("x".repeat(31)),
          Problem.SPRINT_LABEL_TOO_LONG,
          "Le libellé du sprint ne doit pas dépasser 30 caractères.");
    }

    @Test
    @DisplayName("Saisie du commentaire : nettoyé ; texte vide = commentaire effacé")
    void comment() {
      assertThat(Rules.comment("  Bonne livraison malgré les absences "))
          .isEqualTo("Bonne livraison malgré les absences");
      assertThat(Rules.comment("   ")).isEmpty();
      assertThat(Rules.comment(null)).isEmpty();
      assertThat(Rules.comment(" " + "c".repeat(200) + " ")).hasSize(200);
    }

    @Test
    @DisplayName("Commentaire trop long : 201 caractères refusés")
    void commentTooLong() {
      refused(
          () -> Rules.comment("c".repeat(201)),
          Problem.COMMENT_TOO_LONG,
          "Le commentaire ne doit pas dépasser 200 caractères.");
    }
  }

  @Nested
  @DisplayName("ressenti-sprint")
  class Ressenti {

    @Test
    @DisplayName("Saisie réussie : 4 sur 5")
    void success() {
      assertThat(Rules.note(4, 5)).isEqualTo(4);
    }

    @Test
    @DisplayName("Notes proposées selon l'échelle : 1 à 7 acceptées, 0 et 8 refusées")
    void notesByScale() {
      for (int note = 1; note <= 7; note++) {
        assertThat(Rules.note(note, 7)).isEqualTo(note);
      }
      refused(
          () -> Rules.note(0, 7),
          Problem.NOTE_OUT_OF_RANGE,
          "La note doit être un nombre entier compris entre 1 et 7.");
      refused(
          () -> Rules.note(8, 7),
          Problem.NOTE_OUT_OF_RANGE,
          "La note doit être un nombre entier compris entre 1 et 7.");
    }

    @Test
    @DisplayName("Validation sans note")
    void noNote() {
      refused(
          () -> Rules.note(null, 5),
          Problem.NOTE_REQUIRED,
          "Choisissez une note avant de valider.");
    }

    @Test
    @DisplayName("Même pseudo avec une casse différente : même clé")
    void pseudoCaseInsensitive() {
      assertThat(Normalization.key(Rules.pseudo(" alice")))
          .isEqualTo(Normalization.key(Rules.pseudo("Alice")));
    }
  }
}
