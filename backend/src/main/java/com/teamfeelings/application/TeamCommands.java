package com.teamfeelings.application;

import com.teamfeelings.application.Views.ClosedSprint;
import com.teamfeelings.application.Views.OpenedSprint;
import com.teamfeelings.application.Views.SprintComment;
import com.teamfeelings.application.Views.TeamView;
import com.teamfeelings.domain.Feeling;
import com.teamfeelings.domain.Limits;
import com.teamfeelings.domain.Normalization;
import com.teamfeelings.domain.Problem;
import com.teamfeelings.domain.Rules;
import com.teamfeelings.domain.Sprint;
import com.teamfeelings.domain.SprintOpening;
import com.teamfeelings.domain.Team;
import com.teamfeelings.domain.TeamRules;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.Base64;
import java.util.function.Function;

/**
 * Cas d'usage d'écriture (design D1, D3), un par opération. Chaque écriture s'exécute dans une
 * transaction qui verrouille d'abord la ligne de l'équipe : ouverture, clôture et vote d'une même
 * équipe sont sérialisés. La révision de l'équipe augmente, puis les postes sont prévenus après le
 * commit. Une saisie refusée ne modifie rien et ne prévient personne.
 */
public final class TeamCommands {

  private static final Base64.Encoder TEAM_ID = Base64.getUrlEncoder().withoutPadding();

  private final TeamRepository teams;
  private final SprintRepository sprints;
  private final FeelingRepository feelings;
  private final Transactions transactions;
  private final TeamNotifier notifier;
  private final Clock clock;
  private final SecureRandom random = new SecureRandom();

  public TeamCommands(
      TeamRepository teams,
      SprintRepository sprints,
      FeelingRepository feelings,
      Transactions transactions,
      TeamNotifier notifier,
      Clock clock) {
    this.teams = teams;
    this.sprints = sprints;
    this.feelings = feelings;
    this.transactions = transactions;
    this.notifier = notifier;
    this.clock = clock;
  }

  /** {@code joinTeam} : rejoint l'équipe, en la créant avec l'échelle par défaut si besoin. */
  public TeamView joinTeam(String rawName) {
    String name = Rules.teamName(rawName);
    String key = Normalization.key(name);
    Team team =
        teams
            .findByNameKey(key)
            .orElseGet(
                () -> {
                  // En cas de création concurrente, la première insertion gagne.
                  teams.insertIfAbsent(
                      newTeamId(), name, key, Limits.DEFAULT_SCALE, clock.instant());
                  return teams.findByNameKey(key).orElseThrow();
                });
    return new TeamView(team.teamId(), team.name(), team.scale());
  }

  /** {@code setScale}. */
  public TeamView setScale(String teamId, Integer rawScale) {
    int scale = Rules.scale(rawScale);
    return write(
        teamId,
        team -> {
          teams.updateScale(teamId, scale);
          return new TeamView(team.teamId(), team.name(), scale);
        });
  }

  /** {@code openSprint} : voir {@link SprintOpening}. */
  public OpenedSprint openSprint(String teamId, String rawLabel) {
    String label = Rules.sprintLabel(rawLabel);
    String key = Normalization.key(label);
    // Le libellé du sprint en cours ouvert ne change rien : pas d'écriture, pas de notification.
    Outcome<OpenedSprint> outcome =
        transactions.inTransaction(
            () -> {
              Team team = locked(teamId);
              Sprint current = current(team);
              SprintOpening decision =
                  TeamRules.openSprint(
                      label, sprints.findByLabelKey(teamId, key).orElse(null), current);
              if (decision instanceof SprintOpening.Unchanged(Sprint same)) {
                return new Outcome<>(new OpenedSprint(same.sprintId(), same.label(), null), -1);
              }
              SprintOpening.Create create = (SprintOpening.Create) decision;
              if (create.toClose() != null) {
                sprints.close(create.toClose().sprintId(), clock.instant());
              }
              long sprintId = sprints.insert(teamId, label, key, clock.instant());
              teams.updateCurrentSprint(teamId, sprintId);
              String closed = create.toClose() == null ? null : create.toClose().label();
              return new Outcome<>(
                  new OpenedSprint(sprintId, label, closed), teams.bumpRevision(teamId));
            });
    return outcome.notifyAndReturn(teamId);
  }

  /** {@code closeSprint} : clôture définitive du sprint en cours. */
  public ClosedSprint closeSprint(String teamId) {
    return write(
        teamId,
        team -> {
          Sprint sprint = TeamRules.sprintToClose(current(team));
          sprints.close(sprint.sprintId(), clock.instant());
          return new ClosedSprint(sprint.label(), feelings.count(sprint.sprintId()));
        });
  }

  /** {@code setComment} : texte vide = commentaire effacé ; possible sur un sprint clos. */
  public SprintComment setComment(String teamId, long sprintId, String rawComment) {
    String comment = Rules.comment(rawComment);
    return write(
        teamId,
        team -> {
          Sprint sprint = sprint(teamId, sprintId);
          sprints.updateComment(sprintId, comment);
          return new SprintComment(sprint.label(), comment);
        });
  }

  /** {@code saveFeeling} : remplace la saisie précédente du même pseudo (sans casse ni espaces). */
  public Feeling saveFeeling(String teamId, long sprintId, String rawPseudo, Integer rawNote) {
    String pseudo = Rules.pseudo(rawPseudo);
    return write(
        teamId,
        team -> {
          Sprint current = current(team);
          TeamRules.checkVote(current, current == null ? null : sprint(teamId, sprintId));
          int note = Rules.note(rawNote, team.scale());
          Feeling feeling = new Feeling(pseudo, note, team.scale(), clock.instant());
          feelings.upsert(sprintId, Normalization.key(pseudo), feeling);
          return feeling;
        });
  }

  /** Écriture verrouillée qui incrémente la révision, puis prévient les postes après le commit. */
  private <T> T write(String teamId, Function<Team, T> action) {
    Outcome<T> outcome =
        transactions.inTransaction(
            () -> {
              T result = action.apply(locked(teamId));
              return new Outcome<>(result, teams.bumpRevision(teamId));
            });
    return outcome.notifyAndReturn(teamId);
  }

  private Team locked(String teamId) {
    return teams.lock(teamId).orElseThrow(Problem.TEAM_NOT_FOUND::error);
  }

  private Sprint current(Team team) {
    return team.currentSprintId() == null
        ? null
        : sprints.find(team.teamId(), team.currentSprintId()).orElseThrow();
  }

  private Sprint sprint(String teamId, long sprintId) {
    return sprints.find(teamId, sprintId).orElseThrow(Problem.SPRINT_NOT_FOUND::error);
  }

  private String newTeamId() {
    byte[] bytes = new byte[16];
    random.nextBytes(bytes);
    return TEAM_ID.encodeToString(bytes);
  }

  /** Résultat d'une transaction et révision à diffuser ({@code -1} : rien n'a changé). */
  private final class Outcome<T> {
    private final T result;
    private final long revision;

    Outcome(T result, long revision) {
      this.result = result;
      this.revision = revision;
    }

    T notifyAndReturn(String teamId) {
      if (revision >= 0) {
        notifier.teamChanged(teamId, revision);
      }
      return result;
    }
  }
}
