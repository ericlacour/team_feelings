package com.teamfeelings.adapter.out.persistence;

import com.teamfeelings.application.SprintRepository;
import com.teamfeelings.domain.Sprint;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Les sprints en SQL. */
@Repository
class JdbcSprintRepository implements SprintRepository {

  private static final String COLUMNS = "sprint_id, label, comment, opened_at, closed_at";

  private final JdbcClient jdbc;

  JdbcSprintRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public Optional<Sprint> find(String teamId, long sprintId) {
    return jdbc.sql("select " + COLUMNS + " from sprint where team_id = :team and sprint_id = :id")
        .param("team", teamId)
        .param("id", sprintId)
        .query(JdbcSprintRepository::map)
        .optional();
  }

  @Override
  public Optional<Sprint> findByLabelKey(String teamId, String labelKey) {
    return jdbc.sql("select " + COLUMNS + " from sprint where team_id = :team and label_key = :key")
        .param("team", teamId)
        .param("key", labelKey)
        .query(JdbcSprintRepository::map)
        .optional();
  }

  @Override
  public long insert(String teamId, String label, String labelKey, Instant openedAt) {
    return jdbc.sql(
            "insert into sprint (team_id, label, label_key, opened_at)"
                + " values (:team, :label, :key, :openedAt) returning sprint_id")
        .param("team", teamId)
        .param("label", label)
        .param("key", labelKey)
        .param("openedAt", Timestamp.from(openedAt))
        .query(Long.class)
        .single();
  }

  @Override
  public void close(long sprintId, Instant closedAt) {
    jdbc.sql("update sprint set closed_at = :closedAt where sprint_id = :id and closed_at is null")
        .param("closedAt", Timestamp.from(closedAt))
        .param("id", sprintId)
        .update();
  }

  @Override
  public void updateComment(long sprintId, String comment) {
    jdbc.sql("update sprint set comment = :comment where sprint_id = :id")
        .param("comment", comment)
        .param("id", sprintId)
        .update();
  }

  @Override
  public List<Sprint> listByTeam(String teamId) {
    return jdbc.sql(
            "select "
                + COLUMNS
                + " from sprint where team_id = :team order by opened_at desc, sprint_id desc")
        .param("team", teamId)
        .query(JdbcSprintRepository::map)
        .list();
  }

  private static Sprint map(ResultSet rs, int row) throws SQLException {
    Timestamp closedAt = rs.getTimestamp("closed_at");
    return new Sprint(
        rs.getLong("sprint_id"),
        rs.getString("label"),
        rs.getString("comment"),
        rs.getTimestamp("opened_at").toInstant(),
        closedAt == null ? null : closedAt.toInstant());
  }
}
