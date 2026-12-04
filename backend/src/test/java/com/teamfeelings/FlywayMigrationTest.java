package com.teamfeelings;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

/** Les migrations Flyway s'appliquent au démarrage, sur une base vide. */
@SpringBootTest
class FlywayMigrationTest extends PostgresTestBase {

  @Autowired JdbcTemplate jdbc;

  @Test
  void appliesTheInitialMigrationAtStartup() {
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM flyway_schema_history WHERE version = '1' AND success",
                Integer.class))
        .isEqualTo(1);
    assertThat(jdbc.queryForObject("SELECT obj_description('public'::regnamespace)", String.class))
        .isEqualTo("Team Feelings : ressenti de sprint");
  }
}
