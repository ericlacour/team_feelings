package com.teamfeelings.config;

import com.teamfeelings.application.FeelingRepository;
import com.teamfeelings.application.SprintRepository;
import com.teamfeelings.application.TeamCommands;
import com.teamfeelings.application.TeamNotifier;
import com.teamfeelings.application.TeamQueries;
import com.teamfeelings.application.TeamRepository;
import com.teamfeelings.application.Transactions;
import java.time.Clock;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Assemblage des cas d'usage, qui ignorent Spring. */
@Configuration
public class UseCaseConfig {

  @Bean
  public TeamCommands teamCommands(
      TeamRepository teams,
      SprintRepository sprints,
      FeelingRepository feelings,
      Transactions transactions,
      ObjectProvider<TeamNotifier> notifier,
      Clock clock) {
    // Provisoire : le diffuseur WebSocket arrive avec la tâche 5.1.
    return new TeamCommands(
        teams, sprints, feelings, transactions, notifier.getIfAvailable(() -> (t, r) -> {}), clock);
  }

  @Bean
  public TeamQueries teamQueries(
      TeamRepository teams, SprintRepository sprints, FeelingRepository feelings) {
    return new TeamQueries(teams, sprints, feelings);
  }
}
