/**
 * Webservice simulé en mémoire pour les tests de composants : mêmes règles et mêmes messages que
 * le domaine Java, réduits à ce que les tests exercent. Ne sert qu'aux tests.
 */
import { vi } from 'vitest';

import {
  ClosedSprint,
  Feeling,
  OpenedSprint,
  SprintComment,
  SprintResults,
  SprintSummary,
  Team,
  TeamState,
} from '../api/models';
import { ApiError } from '../api/team-api';

interface FakeSprint {
  sprintId: number;
  label: string;
  comment: string;
  closed: boolean;
  feelings: Map<string, Feeling>;
}

const key = (value: string) => value.trim().toLocaleLowerCase('fr');
const invalid = (message: string) => new ApiError(message, 400);
const conflict = (message: string) => new ApiError(message, 409);

export class FakeApi {
  teamId = 'Qm7tY2wR9pLk4XcV8bNz3D';
  name = 'Licorne';
  scale = 5;
  sprints: FakeSprint[] = [];
  current: FakeSprint | null = null;
  exists = true;
  private nextId = 11;

  /** Ajoute des ressentis d'autres membres au sprint en cours. */
  votes(...entries: [string, number, number?][]): this {
    for (const [pseudo, note, scale] of entries) {
      this.current!.feelings.set(key(pseudo), {
        pseudo,
        note,
        scale: scale ?? this.scale,
        updatedAt: '2026-12-04T10:00:00Z',
      });
    }
    return this;
  }

  private team(teamId: string): void {
    if (!this.exists || teamId !== this.teamId) {
      throw new ApiError('Cette équipe n’existe pas : reconnectez-vous.', 404);
    }
  }

  readonly joinTeam = vi.fn(async (name: string): Promise<Team> => {
    if (!name.trim()) throw invalid("Le nom d'équipe est obligatoire.");
    if (name.trim().length > 40)
      throw invalid("Le nom d'équipe ne doit pas dépasser 40 caractères.");
    this.exists = true;
    return { teamId: this.teamId, name: this.name, scale: this.scale };
  });

  readonly getTeamState = vi.fn(async (teamId: string, pseudo: string): Promise<TeamState> => {
    this.team(teamId);
    const s = this.current;
    const mine = s?.feelings.get(key(pseudo));
    return {
      teamId,
      name: this.name,
      scale: this.scale,
      sprint: s
        ? {
            sprintId: s.sprintId,
            label: s.label,
            comment: s.comment,
            closed: s.closed,
            myFeeling: mine
              ? { note: mine.note, scale: mine.scale, updatedAt: mine.updatedAt }
              : null,
          }
        : null,
    };
  });

  readonly setScale = vi.fn(async (teamId: string, scale: number | null): Promise<Team> => {
    this.team(teamId);
    if (scale === null || !Number.isInteger(scale) || scale < 3 || scale > 10) {
      throw invalid("L'échelle doit être un nombre entier compris entre 3 et 10.");
    }
    this.scale = scale;
    return { teamId, name: this.name, scale };
  });

  readonly listSprints = vi.fn(async (teamId: string): Promise<SprintSummary[]> => {
    this.team(teamId);
    return [...this.sprints].reverse().map((s) => ({
      sprintId: s.sprintId,
      label: s.label,
      current: s === this.current,
      closed: s.closed,
    }));
  });

  readonly openSprint = vi.fn(async (teamId: string, raw: string): Promise<OpenedSprint> => {
    this.team(teamId);
    const label = raw.trim();
    if (!label) throw invalid('Le libellé du sprint est obligatoire.');
    if (label.length > 30)
      throw invalid('Le libellé du sprint ne doit pas dépasser 30 caractères.');
    const same = this.sprints.find((s) => key(s.label) === key(label));
    if (same?.closed) {
      throw conflict(
        `Le sprint « ${same.label} » existe déjà et il est clos : choisissez un autre libellé.`,
      );
    }
    if (same) return { sprintId: same.sprintId, label: same.label, closed: null };
    const previous = this.current && !this.current.closed ? this.current : null;
    if (previous) previous.closed = true;
    const sprint = {
      sprintId: this.nextId++,
      label,
      comment: '',
      closed: false,
      feelings: new Map(),
    };
    this.sprints.push(sprint);
    this.current = sprint;
    return { sprintId: sprint.sprintId, label, closed: previous?.label ?? null };
  });

  readonly closeSprint = vi.fn(async (teamId: string): Promise<ClosedSprint> => {
    this.team(teamId);
    if (!this.current) throw conflict("Aucun sprint n'est ouvert.");
    if (this.current.closed) throw conflict(`Le sprint « ${this.current.label} » est déjà clos.`);
    this.current.closed = true;
    return { label: this.current.label, votes: this.current.feelings.size };
  });

  readonly setComment = vi.fn(
    async (teamId: string, sprintId: number, raw: string): Promise<SprintComment> => {
      this.team(teamId);
      const sprint = this.sprints.find((s) => s.sprintId === sprintId)!;
      const comment = raw.trim();
      if (comment.length > 200)
        throw invalid('Le commentaire ne doit pas dépasser 200 caractères.');
      sprint.comment = comment;
      return { label: sprint.label, comment };
    },
  );

  readonly saveFeeling = vi.fn(
    async (
      teamId: string,
      sprintId: number,
      pseudo: string,
      note: number | null,
    ): Promise<Feeling> => {
      this.team(teamId);
      const sprint = this.sprints.find((s) => s.sprintId === sprintId)!;
      if (sprint.closed) {
        throw conflict(
          `Le sprint « ${sprint.label} » est clos : les votes ne sont plus modifiables.`,
        );
      }
      if (note === null) throw invalid('Choisissez une note avant de valider.');
      const feeling = { pseudo, note, scale: this.scale, updatedAt: '2026-12-04T10:00:00Z' };
      sprint.feelings.set(key(pseudo), feeling);
      return feeling;
    },
  );

  readonly getSprintResults = vi.fn(
    async (teamId: string, sprintId: number): Promise<SprintResults> => {
      this.team(teamId);
      const index = this.sprints.findIndex((s) => s.sprintId === sprintId);
      const sprint = this.sprints[index];
      const before = this.sprints[index - 1];
      return {
        ...aggregate(sprint, this.scale),
        previous: before
          ? { label: before.label, average: aggregate(before, this.scale).average }
          : null,
      };
    },
  );
}

function aggregate(sprint: FakeSprint, scale: number): Omit<SprintResults, 'previous'> {
  const feelings = [...sprint.feelings.values()];
  const values = feelings.map((f) =>
    f.scale === scale ? f.note : 1 + ((f.note - 1) * (scale - 1)) / (f.scale - 1),
  );
  const votes = feelings.length;
  const masked = votes < 3;
  const hidden = masked || !sprint.closed;
  const distribution = Array.from({ length: scale }, () => 0);
  values.forEach((v) => distribution[Math.min(scale, Math.max(1, Math.round(v))) - 1]++);
  return {
    sprintId: sprint.sprintId,
    label: sprint.label,
    scale,
    closed: sprint.closed,
    votes,
    average: hidden ? null : values.reduce((a, b) => a + b, 0) / votes,
    distribution: hidden ? null : distribution,
    voters: feelings
      .map((f) => f.pseudo)
      .sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' })),
    convertedCount: feelings.filter((f) => f.scale !== scale).length,
    masked,
    missing: Math.max(0, 3 - votes),
  };
}
