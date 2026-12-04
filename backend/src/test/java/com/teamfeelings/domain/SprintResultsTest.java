package com.teamfeelings.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Scénarios chiffrés de resultats-sprint. */
class SprintResultsTest {

  private static final Instant T = Instant.parse("2026-12-04T10:00:00Z");

  private static Sprint closed(String label) {
    return new Sprint(1, label, "", T, T.plusSeconds(3600));
  }

  private static Sprint open(String label) {
    return new Sprint(2, label, "", T, null);
  }

  private static Feeling f(String pseudo, int note, int scale) {
    return new Feeling(pseudo, note, scale, T);
  }

  private static List<Feeling> notes(int scale, int... notes) {
    List<Feeling> feelings = new ArrayList<>();
    for (int i = 0; i < notes.length; i++) {
      feelings.add(f("p" + i, notes[i], scale));
    }
    return feelings;
  }

  @Test
  @DisplayName("Plusieurs votes et répartition : 3, 4, 4, 5 sur 5 → 4 votes, 4,0, [0,0,1,2,1]")
  void severalVotes() {
    SprintResults r = SprintResults.of(closed("Sprint 12"), notes(5, 3, 4, 4, 5), 5, null);
    assertThat(r.votes()).isEqualTo(4);
    assertThat(r.average()).isEqualTo(4.0);
    assertThat(r.distribution()).containsExactly(0, 0, 1, 2, 1);
    assertThat(r.masked()).isFalse();
    assertThat(r.missing()).isZero();
    assertThat(r.convertedCount()).isZero();
    assertThat(r.label()).isEqualTo("Sprint 12");
    assertThat(r.sprintId()).isEqualTo(1);
    assertThat(r.closed()).isTrue();
    assertThat(r.scale()).isEqualTo(5);
  }

  @Test
  @DisplayName("Moyenne non entière : 2, 4, 5 → 3,666… (affichée 3,7)")
  void nonIntegerAverage() {
    SprintResults r = SprintResults.of(closed("S"), notes(5, 2, 4, 5), 5, null);
    assertThat(r.average()).isEqualTo(11.0 / 3);
  }

  @Test
  @DisplayName("Aucun vote : ni moyenne ni répartition")
  void noVote() {
    SprintResults r = SprintResults.of(closed("S"), List.of(), 5, null);
    assertThat(r.votes()).isZero();
    assertThat(r.average()).isNull();
    assertThat(r.distribution()).isNull();
    assertThat(r.voters()).isEmpty();
    assertThat(r.missing()).isEqualTo(3);
    assertThat(r.masked()).isTrue();
  }

  @Test
  @DisplayName("Notes sur deux échelles : 5/5, 4/10, 7/10 sur 10 → 7,0, 1 note convertie")
  void twoScales() {
    List<Feeling> feelings = List.of(f("Alice", 5, 5), f("Bob", 4, 10), f("Carole", 7, 10));
    SprintResults r = SprintResults.of(closed("S"), feelings, 10, null);
    assertThat(ScaleConversion.convert(5, 5, 10)).isEqualTo(10.0);
    assertThat(r.average()).isEqualTo(7.0);
    assertThat(r.convertedCount()).isEqualTo(1);
    assertThat(r.distribution()).containsExactly(0, 0, 0, 1, 0, 0, 1, 0, 0, 1);
  }

  @Test
  @DisplayName("Note convertie non entière : 4/5 → 7,75, rangée sur 8 ; moyenne 3,25")
  void convertedNonInteger() {
    List<Feeling> feelings = List.of(f("Alice", 4, 5), f("Bob", 1, 10), f("Carole", 1, 10));
    SprintResults r = SprintResults.of(closed("S"), feelings, 10, null);
    assertThat(ScaleConversion.convert(4, 5, 10)).isEqualTo(7.75);
    assertThat(r.average()).isEqualTo(3.25);
    assertThat(r.distribution()).containsExactly(2, 0, 0, 0, 0, 0, 0, 1, 0, 0);
  }

  @Test
  @DisplayName("Arrondi au demi supérieur : 2/3 → 5,5 sur 10, rangée sur 6")
  void halfUp() {
    assertThat(ScaleConversion.convert(2, 3, 10)).isEqualTo(5.5);
    assertThat(ScaleConversion.nearest(5.5, 10)).isEqualTo(6);
    assertThat(ScaleConversion.nearest(0.2, 10)).isEqualTo(1);
    assertThat(ScaleConversion.nearest(12, 10)).isEqualTo(10);
  }

  @Test
  @DisplayName("Notes déjà sur l'échelle actuelle : aucune conversion")
  void noConversion() {
    assertThat(SprintResults.of(closed("S"), notes(7, 1, 7, 3), 7, null).convertedCount()).isZero();
  }

  @Test
  @DisplayName("Conversion sous le seuil : 1 note convertie, sans moyenne ni répartition")
  void conversionUnderThreshold() {
    SprintResults r =
        SprintResults.of(closed("S"), List.of(f("Alice", 4, 5), f("Bob", 6, 10)), 10, null);
    assertThat(r.convertedCount()).isEqualTo(1);
    assertThat(r.average()).isNull();
    assertThat(r.distribution()).isNull();
  }

  @Test
  @DisplayName("Votants affichés : « alice, Bob, Carole », sans tenir compte de la casse")
  void votersSorted() {
    List<Feeling> feelings =
        List.of(f("Bob", 3, 5), f("Carole", 4, 5), f("alice", 2, 5), f("Élodie", 5, 5));
    assertThat(SprintResults.of(open("S"), feelings, 5, null).voters())
        .containsExactly("alice", "Bob", "Carole", "Élodie");
  }

  @Test
  @DisplayName("Seuil d'anonymat : 1, 2 puis 3 votes sur un sprint clos")
  void threshold() {
    SprintResults one = SprintResults.of(closed("S"), notes(5, 4), 5, null);
    SprintResults two = SprintResults.of(closed("S"), notes(5, 4, 2), 5, null);
    SprintResults three = SprintResults.of(closed("S"), notes(5, 4, 2, 3), 5, null);
    assertThat(one.average()).isNull();
    assertThat(one.missing()).isEqualTo(2);
    assertThat(two.average()).isNull();
    assertThat(two.distribution()).isNull();
    assertThat(two.masked()).isTrue();
    assertThat(two.missing()).isEqualTo(1);
    assertThat(two.voters()).hasSize(2);
    assertThat(three.average()).isEqualTo(3.0);
    assertThat(three.masked()).isFalse();
    assertThat(three.missing()).isZero();
  }

  @Test
  @DisplayName("Sprint ouvert : votes et votants, rien de chiffré, même avec 5 votes")
  void openSprintHidden() {
    SprintResults r = SprintResults.of(open("S"), notes(5, 1, 2, 3, 4, 5), 5, null);
    assertThat(r.votes()).isEqualTo(5);
    assertThat(r.voters()).hasSize(5);
    assertThat(r.average()).isNull();
    assertThat(r.distribution()).isNull();
    assertThat(r.masked()).isFalse();
    assertThat(r.closed()).isFalse();
  }

  @Test
  @DisplayName("Jauge : 5, 6, 7, 8, 9, 10 sur 10 → 7,5")
  void gauge() {
    assertThat(SprintResults.of(closed("S"), notes(10, 5, 6, 7, 8, 9, 10), 10, null).average())
        .isEqualTo(7.5);
  }

  @Test
  @DisplayName("Changement d'échelle après la clôture : recalcul sur 10 des mêmes votes")
  void rescaled() {
    SprintResults r = SprintResults.of(closed("S"), notes(5, 3, 4, 4, 5), 10, null);
    assertThat(r.average()).isEqualTo((5.5 + 7.75 + 7.75 + 10) / 4);
    assertThat(r.convertedCount()).isEqualTo(4);
    assertThat(r.distribution()).hasSize(10);
  }

  @Test
  @DisplayName("Sprint précédent : libellé et moyenne exacte (6,25)")
  void previous() {
    var before = new SprintResults.SprintFeelings(closed("Sprint 1"), notes(10, 5, 6, 7, 7));
    SprintResults r = SprintResults.of(closed("Sprint 2"), notes(10, 8, 8, 8), 10, before);
    assertThat(r.previous()).isEqualTo(new SprintResults.Previous("Sprint 1", 6.25));
    assertThat(r.average()).isEqualTo(8.0);
  }

  @Test
  @DisplayName("Premier sprint : pas de sprint précédent")
  void firstSprint() {
    assertThat(SprintResults.of(closed("Sprint 1"), notes(5, 3, 3, 3), 5, null).previous())
        .isNull();
  }

  @Test
  @DisplayName("Sprint précédent sans vote ou sous le seuil : moyenne précédente masquée")
  void previousMasked() {
    var empty = new SprintResults.SprintFeelings(closed("Sprint 1"), List.of());
    var two = new SprintResults.SprintFeelings(closed("Sprint 1"), notes(5, 3, 4));
    assertThat(SprintResults.of(closed("Sprint 2"), notes(5, 3, 3, 3), 5, empty).previous())
        .isEqualTo(new SprintResults.Previous("Sprint 1", null));
    assertThat(SprintResults.of(closed("Sprint 2"), notes(5, 3, 3, 3), 5, two).previous().average())
        .isNull();
  }

  @Test
  @DisplayName("Sprint précédent encore ouvert : moyenne précédente masquée")
  void previousOpen() {
    var before = new SprintResults.SprintFeelings(open("Sprint 1"), notes(5, 3, 4, 5));
    assertThat(SprintResults.of(open("Sprint 2"), notes(5, 1, 2, 3, 4, 5), 5, before).previous())
        .isEqualTo(new SprintResults.Previous("Sprint 1", null));
  }

  @Test
  @DisplayName("Les listes renvoyées sont immuables")
  void immutable() {
    SprintResults r = SprintResults.of(closed("S"), notes(5, 3, 4, 4), 5, null);
    assertThat(r.voters()).isUnmodifiable();
    assertThat(r.distribution()).isUnmodifiable();
  }
}
