-- Parité : équipes, sprints et ressentis partagés (design parite-angular-java, D2).
-- Les colonnes *_key portent la normalisation du prototype (trim, puis minuscules en locale
-- française), calculée par le domaine ; le texte saisi la première fois est gardé pour l'affichage.

CREATE TABLE team (
  team_id           varchar(22)  PRIMARY KEY,
  name              varchar(40)  NOT NULL CHECK (char_length(name) >= 1),
  name_key          varchar(40)  NOT NULL CONSTRAINT team_name_key_uq UNIQUE,
  scale             integer      NOT NULL DEFAULT 5 CONSTRAINT team_scale_ck CHECK (scale BETWEEN 3 AND 10),
  current_sprint_id bigint,
  revision          bigint       NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at        timestamptz  NOT NULL
);

CREATE TABLE sprint (
  sprint_id  bigserial    PRIMARY KEY,
  team_id    varchar(22)  NOT NULL REFERENCES team (team_id) ON DELETE CASCADE,
  label      varchar(30)  NOT NULL CHECK (char_length(label) >= 1),
  label_key  varchar(30)  NOT NULL,
  comment    varchar(200) NOT NULL DEFAULT '',
  opened_at  timestamptz  NOT NULL,
  closed_at  timestamptz,
  CONSTRAINT sprint_label_key_uq UNIQUE (team_id, label_key),
  CONSTRAINT sprint_closed_after_opened_ck CHECK (closed_at IS NULL OR closed_at >= opened_at)
);

CREATE INDEX sprint_team_order_ix ON sprint (team_id, opened_at DESC, sprint_id DESC);

ALTER TABLE team
  ADD CONSTRAINT team_current_sprint_fk FOREIGN KEY (current_sprint_id) REFERENCES sprint (sprint_id);

CREATE TABLE feeling (
  sprint_id  bigint       NOT NULL REFERENCES sprint (sprint_id) ON DELETE CASCADE,
  pseudo     varchar(40)  NOT NULL CHECK (char_length(pseudo) >= 1),
  pseudo_key varchar(40)  NOT NULL,
  note       integer      NOT NULL,
  scale      integer      NOT NULL CONSTRAINT feeling_scale_ck CHECK (scale BETWEEN 3 AND 10),
  updated_at timestamptz  NOT NULL,
  PRIMARY KEY (sprint_id, pseudo_key),
  CONSTRAINT feeling_note_ck CHECK (note BETWEEN 1 AND scale)
);

COMMENT ON TABLE team IS 'Équipe : nom, échelle, sprint en cours, révision pour le temps réel';
COMMENT ON TABLE sprint IS 'Sprint d''une équipe ; clos dès que closed_at est renseigné';
COMMENT ON TABLE feeling IS 'Ressenti d''un pseudo pour un sprint, avec l''échelle de la saisie';
