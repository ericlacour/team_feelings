package com.teamfeelings.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.teamfeelings.PostgresTestBase;
import com.teamfeelings.domain.DomainException;
import java.sql.Timestamp;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Clôture et votes lancés en parallèle : le verrou de la ligne {@code team} sérialise les
 * écritures, si bien qu'aucun vote n'est enregistré après {@code closed_at} (« Vote envoyé après la
 * clôture »).
 */
@SpringBootTest
class ConcurrencyTest extends PostgresTestBase {

  private static final int ROUNDS = 40;
  private static final int VOTERS = 6;

  @Autowired TeamCommands commands;
  @Autowired JdbcTemplate jdbc;

  @Test
  void noVoteIsSavedAfterTheClosure() throws Exception {
    ExecutorService pool = Executors.newFixedThreadPool(VOTERS + 1);
    try {
      for (int round = 0; round < ROUNDS; round++) {
        String team =
            commands.joinTeam("Course " + UUID.randomUUID().toString().substring(0, 13)).teamId();
        long sprint = commands.openSprint(team, "Sprint " + round).sprintId();
        CyclicBarrier start = new CyclicBarrier(VOTERS + 1);
        List<CompletableFuture<Boolean>> votes =
            java.util.stream.IntStream.range(0, VOTERS)
                .mapToObj(
                    i ->
                        CompletableFuture.supplyAsync(
                            () -> {
                              await(start);
                              try {
                                commands.saveFeeling(team, sprint, "p" + i, 3);
                                return true;
                              } catch (DomainException refused) {
                                return false;
                              }
                            },
                            pool))
                .toList();
        CompletableFuture<Integer> closure =
            CompletableFuture.supplyAsync(
                () -> {
                  await(start);
                  return commands.closeSprint(team).votes();
                },
                pool);

        int accepted = (int) votes.stream().filter(CompletableFuture::join).count();
        int countedAtClosure = closure.join();
        Timestamp closedAt =
            jdbc.queryForObject(
                "select closed_at from sprint where sprint_id = ?", Timestamp.class, sprint);
        int afterClosure =
            jdbc.queryForObject(
                "select count(*) from feeling where sprint_id = ? and updated_at > ?",
                Integer.class,
                sprint,
                closedAt);
        int stored =
            jdbc.queryForObject(
                "select count(*) from feeling where sprint_id = ?", Integer.class, sprint);

        assertThat(afterClosure).isZero();
        assertThat(stored).isEqualTo(accepted).isEqualTo(countedAtClosure);
      }
    } finally {
      pool.shutdownNow();
    }
  }

  private static void await(CyclicBarrier barrier) {
    try {
      barrier.await();
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }
}
