package com.teamfeelings.adapter.out.persistence;

import com.teamfeelings.application.FeelingRepository;
import com.teamfeelings.domain.Feeling;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Les ressentis en SQL. */
@Repository
class JdbcFeelingRepository implements FeelingRepository {

  private static final String COLUMNS = "pseudo, note, scale, updated_at";

  private final JdbcClient jdbc;

  JdbcFeelingRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public void upsert(long sprintId, String pseudoKey, Feeling feeling) {
    jdbc.sql(
            "insert into feeling (sprint_id, pseudo, pseudo_key, note, scale, updated_at)"
                + " values (:sprint, :pseudo, :key, :note, :scale, :updatedAt)"
                + " on conflict (sprint_id, pseudo_key) do update set pseudo = excluded.pseudo,"
                + " note = excluded.note, scale = excluded.scale, updated_at = excluded.updated_at")
        .param("sprint", sprintId)
        .param("pseudo", feeling.pseudo())
        .param("key", pseudoKey)
        .param("note", feeling.note())
        .param("scale", feeling.scale())
        .param("updatedAt", Timestamp.from(feeling.updatedAt()))
        .update();
  }

  @Override
  public Optional<Feeling> find(long sprintId, String pseudoKey) {
    return jdbc.sql(
            "select " + COLUMNS + " from feeling where sprint_id = :sprint and pseudo_key = :key")
        .param("sprint", sprintId)
        .param("key", pseudoKey)
        .query(JdbcFeelingRepository::map)
        .optional();
  }

  @Override
  public List<Feeling> listBySprint(long sprintId) {
    return jdbc.sql("select " + COLUMNS + " from feeling where sprint_id = :sprint")
        .param("sprint", sprintId)
        .query(JdbcFeelingRepository::map)
        .list();
  }

  @Override
  public int count(long sprintId) {
    return jdbc.sql("select count(*) from feeling where sprint_id = :sprint")
        .param("sprint", sprintId)
        .query(Integer.class)
        .single();
  }

  private static Feeling map(ResultSet rs, int row) throws SQLException {
    return new Feeling(
        rs.getString("pseudo"),
        rs.getInt("note"),
        rs.getInt("scale"),
        rs.getTimestamp("updated_at").toInstant());
  }
}
