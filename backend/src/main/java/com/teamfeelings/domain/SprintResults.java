package com.teamfeelings.domain;

import java.text.Collator;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;

/**
 * Résultats d'un sprint exprimés sur l'échelle actuelle de l'équipe. Ne contient jamais
 * l'association pseudo → note : seulement des agrégats et la liste triée des votants.
 *
 * <p>{@code average} et {@code distribution} valent {@code null} sous le seuil d'anonymat ({@link
 * Limits#ANONYMITY_MIN} votes) et tant que le sprint est ouvert, comme {@code computeResults} du
 * prototype.
 *
 * @param distribution nombre de votes par note entière de 1 à {@code scale}
 * @param convertedCount nombre de notes saisies sur une autre échelle
 * @param masked moins de {@link Limits#ANONYMITY_MIN} votes
 * @param missing votes manquants pour atteindre le seuil
 * @param previous sprint ouvert juste avant, ou {@code null}
 */
public record SprintResults(
    long sprintId,
    String label,
    int scale,
    boolean closed,
    int votes,
    Double average,
    List<Integer> distribution,
    List<String> voters,
    int convertedCount,
    boolean masked,
    int missing,
    Previous previous) {

  /** Sprint ouvert juste avant : son libellé et sa moyenne, {@code null} si elle est masquée. */
  public record Previous(String label, Double average) {}

  public SprintResults {
    distribution = distribution == null ? null : List.copyOf(distribution);
    voters = List.copyOf(voters);
  }

  /**
   * Calcule les résultats d'un sprint.
   *
   * @param sprint sprint consulté
   * @param feelings ses ressentis
   * @param scale échelle actuelle de l'équipe
   * @param previous sprint ouvert juste avant et ses ressentis, ou {@code null}
   */
  public static SprintResults of(
      Sprint sprint, Collection<Feeling> feelings, int scale, SprintFeelings previous) {
    Aggregate aggregate = Aggregate.of(feelings, scale, sprint.closed());
    return new SprintResults(
        sprint.sprintId(),
        sprint.label(),
        scale,
        sprint.closed(),
        aggregate.votes,
        aggregate.average,
        aggregate.distribution,
        aggregate.voters,
        aggregate.convertedCount,
        aggregate.masked,
        Math.max(0, Limits.ANONYMITY_MIN - aggregate.votes),
        previous == null
            ? null
            : new Previous(
                previous.sprint().label(),
                Aggregate.of(previous.feelings(), scale, previous.sprint().closed()).average));
  }

  /** Un sprint et ses ressentis. */
  public record SprintFeelings(Sprint sprint, Collection<Feeling> feelings) {}

  private record Aggregate(
      int votes,
      Double average,
      List<Integer> distribution,
      List<String> voters,
      int convertedCount,
      boolean masked) {

    static Aggregate of(Collection<Feeling> feelings, int scale, boolean closed) {
      int[] counts = new int[scale];
      List<String> voters = new ArrayList<>(feelings.size());
      double total = 0;
      int converted = 0;
      for (Feeling feeling : feelings) {
        double value = ScaleConversion.convert(feeling.note(), feeling.scale(), scale);
        if (feeling.scale() != scale) {
          converted++;
        }
        total += value;
        counts[ScaleConversion.nearest(value, scale) - 1]++;
        voters.add(feeling.pseudo());
      }
      Collator collator = Collator.getInstance(Locale.FRENCH);
      collator.setStrength(Collator.PRIMARY);
      voters.sort(collator);
      int votes = voters.size();
      boolean masked = votes < Limits.ANONYMITY_MIN;
      // Rien de chiffré tant que le sprint est ouvert : l'écart entre deux affichages révélerait
      // la note du dernier votant.
      boolean hidden = masked || !closed;
      List<Integer> distribution = new ArrayList<>(scale);
      for (int count : counts) {
        distribution.add(count);
      }
      return new Aggregate(
          votes,
          hidden ? null : total / votes,
          hidden ? null : distribution,
          voters,
          converted,
          masked);
    }
  }
}
