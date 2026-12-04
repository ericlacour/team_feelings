package com.teamfeelings.application;

import com.teamfeelings.application.Views.CurrentSprint;
import com.teamfeelings.application.Views.MyFeeling;
import com.teamfeelings.application.Views.SprintSummary;
import com.teamfeelings.application.Views.TeamState;
import com.teamfeelings.domain.Normalization;
import com.teamfeelings.domain.Problem;
import com.teamfeelings.domain.Sprint;
import com.teamfeelings.domain.SprintResults;
import com.teamfeelings.domain.Team;
import java.util.List;
import java.util.Objects;

/**
 * Cas d'usage de lecture (design D1, D3). Aucune réponse n'associe un pseudo à sa note : l'état ne
 * contient que le ressenti du pseudo demandé, les résultats que des agrégats.
 */
public final class TeamQueries {

  private final TeamRepository teams;
  private final SprintRepository sprints;
  private final FeelingRepository feelings;

  public TeamQueries(TeamRepository teams, SprintRepository sprints, FeelingRepository feelings) {
    this.teams = teams;
    this.sprints = sprints;
    this.feelings = feelings;
  }

  /** {@code getTeamState} : échelle, sprint en cours, commentaire et ressenti du pseudo. */
  public TeamState getTeamState(String teamId, String pseudo) {
    Team team = team(teamId);
    CurrentSprint current = null;
    if (team.currentSprintId() != null) {
      Sprint sprint = sprints.find(teamId, team.currentSprintId()).orElseThrow();
      MyFeeling mine =
          feelings
              .find(sprint.sprintId(), Normalization.key(pseudo))
              .map(f -> new MyFeeling(f.note(), f.scale(), f.updatedAt()))
              .orElse(null);
      current =
          new CurrentSprint(
              sprint.sprintId(), sprint.label(), sprint.comment(), sprint.closed(), mine);
    }
    return new TeamState(team.teamId(), team.name(), team.scale(), current);
  }

  /** {@code listSprints} : du plus récemment ouvert au plus ancien. */
  public List<SprintSummary> listSprints(String teamId) {
    Team team = team(teamId);
    return sprints.listByTeam(teamId).stream()
        .map(
            s ->
                new SprintSummary(
                    s.sprintId(),
                    s.label(),
                    Objects.equals(team.currentSprintId(), s.sprintId()),
                    s.closed()))
        .toList();
  }

  /** {@code getSprintResults} : sur l'échelle actuelle, avec le sprint ouvert juste avant. */
  public SprintResults getSprintResults(String teamId, long sprintId) {
    Team team = team(teamId);
    List<Sprint> ordered = sprints.listByTeam(teamId);
    int index = -1;
    for (int i = 0; i < ordered.size(); i++) {
      if (ordered.get(i).sprintId() == sprintId) {
        index = i;
      }
    }
    if (index < 0) {
      throw Problem.SPRINT_NOT_FOUND.error();
    }
    Sprint sprint = ordered.get(index);
    SprintResults.SprintFeelings previous = null;
    if (index + 1 < ordered.size()) {
      Sprint before = ordered.get(index + 1);
      previous = new SprintResults.SprintFeelings(before, feelings.listBySprint(before.sprintId()));
    }
    return SprintResults.of(sprint, feelings.listBySprint(sprintId), team.scale(), previous);
  }

  /** Révision courante de l'équipe, envoyée à l'ouverture du canal temps réel. */
  public long currentRevision(String teamId) {
    return team(teamId).revision();
  }

  private Team team(String teamId) {
    return teams.find(teamId).orElseThrow(Problem.TEAM_NOT_FOUND::error);
  }
}
