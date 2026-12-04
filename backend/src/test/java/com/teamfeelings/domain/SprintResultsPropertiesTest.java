package com.teamfeelings.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;
import net.jqwik.api.constraints.IntRange;

/** Propriétés de la conversion d'échelle et du masquage des résultats. */
class SprintResultsPropertiesTest {

  private static final Instant T = Instant.parse("2026-12-04T10:00:00Z");

  @Property
  void conversionKeepsOneAndMaximum(
      @ForAll @IntRange(min = 3, max = 10) int from, @ForAll @IntRange(min = 3, max = 10) int to) {
    assertThat(ScaleConversion.convert(1, from, to)).isEqualTo(1.0);
    assertThat(ScaleConversion.convert(from, from, to)).isEqualTo(to);
  }

  @Property
  void conversionStaysOnTargetScale(
      @ForAll("noteOnScale") int[] noteAndScale, @ForAll @IntRange(min = 3, max = 10) int to) {
    double value = ScaleConversion.convert(noteAndScale[0], noteAndScale[1], to);
    assertThat(value).isBetween(1.0, (double) to);
    assertThat(ScaleConversion.nearest(value, to)).isBetween(1, to);
  }

  @Property
  void noAggregateUnderThreeVotes(
      @ForAll("underThreshold") List<Feeling> feelings,
      @ForAll @IntRange(min = 3, max = 10) int scale,
      @ForAll boolean closed) {
    SprintResults r = SprintResults.of(sprint(closed), feelings, scale, null);
    assertThat(r.average()).isNull();
    assertThat(r.distribution()).isNull();
    assertThat(r.masked()).isTrue();
  }

  @Property
  void noAggregateForOpenSprint(
      @ForAll("feelings") List<Feeling> feelings, @ForAll @IntRange(min = 3, max = 10) int scale) {
    SprintResults r = SprintResults.of(sprint(false), feelings, scale, null);
    assertThat(r.average()).isNull();
    assertThat(r.distribution()).isNull();
    assertThat(r.votes()).isEqualTo(feelings.size());
  }

  @Property
  void aggregatesOnceClosedWithThreeVotes(
      @ForAll("atLeastThreshold") List<Feeling> feelings,
      @ForAll @IntRange(min = 3, max = 10) int scale) {
    SprintResults r = SprintResults.of(sprint(true), feelings, scale, null);
    assertThat(r.average()).isBetween(1.0, (double) scale);
    assertThat(r.distribution()).hasSize(scale);
    assertThat(r.distribution().stream().mapToInt(Integer::intValue).sum())
        .isEqualTo(feelings.size());
    assertThat(r.voters()).hasSameSizeAs(feelings);
  }

  private static Sprint sprint(boolean closed) {
    return new Sprint(1, "S", "", T, closed ? T.plusSeconds(60) : null);
  }

  @Provide
  Arbitrary<int[]> noteOnScale() {
    return Arbitraries.integers()
        .between(3, 10)
        .flatMap(scale -> Arbitraries.integers().between(1, scale).map(n -> new int[] {n, scale}));
  }

  @Provide
  Arbitrary<List<Feeling>> feelings() {
    return feeling().list().ofMaxSize(12);
  }

  @Provide
  Arbitrary<List<Feeling>> underThreshold() {
    return feeling().list().ofMaxSize(Limits.ANONYMITY_MIN - 1);
  }

  @Provide
  Arbitrary<List<Feeling>> atLeastThreshold() {
    return feeling().list().ofMinSize(Limits.ANONYMITY_MIN).ofMaxSize(12);
  }

  private Arbitrary<Feeling> feeling() {
    return Combinators.combine(
            Arbitraries.strings().alpha().ofMinLength(1).ofMaxLength(10), noteOnScale())
        .as((pseudo, ns) -> new Feeling(pseudo, ns[0], ns[1], T));
  }
}
