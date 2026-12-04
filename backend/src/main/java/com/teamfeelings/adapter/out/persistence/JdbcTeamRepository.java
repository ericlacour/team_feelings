package com.teamfeelings.adapter.out.persistence;

import com.teamfeelings.application.TeamRepository;
import com.teamfeelings.domain.Team;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Les équipes en SQL. */
@Repository
class JdbcTeamRepository implements TeamRepository {

  private static final String COLUMNS = "team_id, name, scale, current_sprint_id, revision";

  private final JdbcClient jdbc;

  JdbcTeamRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public Optional<Team> find(String teamId) {
    return jdbc.sql("select " + COLUMNS + " from team where team_id = :id")
        .param("id", teamId)
        .query(JdbcTeamRepository::map)
        .optional();
  }

  @Override
  public Optional<Team> lock(String teamId) {
    return jdbc.sql("select " + COLUMNS + " from team where team_id = :id for update")
        .param("id", teamId)
        .query(JdbcTeamRepository::map)
        .optional();
  }

  @Override
  public Optional<Team> findByNameKey(String nameKey) {
    return jdbc.sql("select " + COLUMNS + " from team where name_key = :key")
        .param("key", nameKey)
        .query(JdbcTeamRepository::map)
        .optional();
  }

  @Override
  public boolean insertIfAbsent(
      String teamId, String name, String nameKey, int scale, Instant createdAt) {
    return jdbc.sql(
                "insert into team (team_id, name, name_key, scale, created_at)"
                    + " values (:id, :name, :key, :scale, :createdAt)"
                    + " on conflict (name_key) do nothing")
            .param("id", teamId)
            .param("name", name)
            .param("key", nameKey)
            .param("scale", scale)
            .param("createdAt", Timestamp.from(createdAt))
            .update()
        == 1;
  }

  @Override
  public void updateScale(String teamId, int scale) {
    jdbc.sql("update team set scale = :scale where team_id = :id")
        .param("scale", scale)
        .param("id", teamId)
        .update();
  }

  @Override
  public void updateCurrentSprint(String teamId, long sprintId) {
    jdbc.sql("update team set current_sprint_id = :sprint where team_id = :id")
        .param("sprint", sprintId)
        .param("id", teamId)
        .update();
  }

  @Override
  public long bumpRevision(String teamId) {
    return jdbc.sql(
            "update team set revision = revision + 1 where team_id = :id returning revision")
        .param("id", teamId)
        .query(Long.class)
        .single();
  }

  private static Team map(ResultSet rs, int row) throws SQLException {
    return new Team(
        rs.getString("team_id"),
        rs.getString("name"),
        rs.getInt("scale"),
        rs.getObject("current_sprint_id", Long.class),
        rs.getLong("revision"));
  }
}
