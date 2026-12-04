package com.teamfeelings.adapter.in.rest;

import com.teamfeelings.application.TeamCommands;
import com.teamfeelings.application.TeamQueries;
import com.teamfeelings.application.Views.ClosedSprint;
import com.teamfeelings.application.Views.OpenedSprint;
import com.teamfeelings.application.Views.SprintComment;
import com.teamfeelings.application.Views.SprintSummary;
import com.teamfeelings.application.Views.TeamState;
import com.teamfeelings.application.Views.TeamView;
import com.teamfeelings.domain.Feeling;
import com.teamfeelings.domain.SprintResults;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Routes REST des équipes (design D1, contrat {@code openapi.yaml}, tag {@code teams}). Le rôle
 * d'animateur est déclaratif : aucune route ne le vérifie.
 */
@RestController
@RequestMapping("/api/teams")
public class TeamController {

  /** Corps de {@code joinTeam}. */
  public record JoinTeamRequest(String name) {}

  /** Corps de {@code setScale}. */
  public record ScaleRequest(Integer scale) {}

  /** Corps de {@code openSprint}. */
  public record OpenSprintRequest(String label) {}

  /** Corps de {@code setComment}. */
  public record CommentRequest(String comment) {}

  /** Corps de {@code saveFeeling}. */
  public record FeelingRequest(String pseudo, Integer note) {}

  private final TeamCommands commands;
  private final TeamQueries queries;

  public TeamController(TeamCommands commands, TeamQueries queries) {
    this.commands = commands;
    this.queries = queries;
  }

  @PutMapping
  public TeamView joinTeam(@RequestBody JoinTeamRequest body) {
    return commands.joinTeam(body.name());
  }

  @GetMapping("/{teamId}/state")
  public TeamState getTeamState(@PathVariable String teamId, @RequestParam String pseudo) {
    return queries.getTeamState(teamId, pseudo);
  }

  @PutMapping("/{teamId}/scale")
  public TeamView setScale(@PathVariable String teamId, @RequestBody ScaleRequest body) {
    return commands.setScale(teamId, body.scale());
  }

  @GetMapping("/{teamId}/sprints")
  public List<SprintSummary> listSprints(@PathVariable String teamId) {
    return queries.listSprints(teamId);
  }

  @PostMapping("/{teamId}/sprints")
  public OpenedSprint openSprint(@PathVariable String teamId, @RequestBody OpenSprintRequest body) {
    return commands.openSprint(teamId, body.label());
  }

  @PostMapping("/{teamId}/sprints/current/close")
  public ClosedSprint closeSprint(@PathVariable String teamId) {
    return commands.closeSprint(teamId);
  }

  @PutMapping("/{teamId}/sprints/{sprintId}/comment")
  public SprintComment setComment(
      @PathVariable String teamId, @PathVariable long sprintId, @RequestBody CommentRequest body) {
    return commands.setComment(teamId, sprintId, body.comment());
  }

  @PutMapping("/{teamId}/sprints/{sprintId}/feelings")
  public Feeling saveFeeling(
      @PathVariable String teamId, @PathVariable long sprintId, @RequestBody FeelingRequest body) {
    return commands.saveFeeling(teamId, sprintId, body.pseudo(), body.note());
  }

  @GetMapping("/{teamId}/sprints/{sprintId}/results")
  public SprintResults getSprintResults(@PathVariable String teamId, @PathVariable long sprintId) {
    return queries.getSprintResults(teamId, sprintId);
  }
}
