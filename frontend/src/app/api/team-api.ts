import { Injectable, InjectionToken, inject } from '@angular/core';

import { APP_CONFIG } from '../config/app-config';
import { MESSAGES } from '../messages.fr';
import {
  ClosedSprint,
  Feeling,
  OpenedSprint,
  SprintComment,
  SprintResults,
  SprintSummary,
  Team,
  TeamState,
} from './models';

/** Erreur à afficher telle quelle : le `detail` du webservice, ou un message du front. */
export class ApiError extends Error {
  constructor(
    message: string,
    /** Statut HTTP, ou 0 si le webservice n'a pas répondu. */
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** `fetch` utilisé par l'API (remplacé dans les tests). */
export const FETCH = new InjectionToken<typeof fetch>('FETCH', {
  providedIn: 'root',
  factory: () => (input, init) => fetch(input, init),
});

/** Durée maximale d'un appel. */
export const API_TIMEOUT_MS = 15_000;

/**
 * Appels REST du contrat (design D1), avec la même interface que `store.js` du prototype, en
 * adressant l'équipe et le sprint par leurs identifiants.
 */
@Injectable({ providedIn: 'root' })
export class TeamApi {
  private readonly base = `${inject(APP_CONFIG).apiBaseUrl}/api/teams`;
  private readonly fetchFn = inject(FETCH);

  joinTeam(name: string): Promise<Team> {
    return this.call('PUT', '', { name });
  }

  getTeamState(teamId: string, pseudo: string): Promise<TeamState> {
    return this.call('GET', `/${teamId}/state?pseudo=${encodeURIComponent(pseudo)}`);
  }

  setScale(teamId: string, scale: number | null): Promise<Team> {
    return this.call('PUT', `/${teamId}/scale`, { scale });
  }

  listSprints(teamId: string): Promise<SprintSummary[]> {
    return this.call('GET', `/${teamId}/sprints`);
  }

  openSprint(teamId: string, label: string): Promise<OpenedSprint> {
    return this.call('POST', `/${teamId}/sprints`, { label });
  }

  closeSprint(teamId: string): Promise<ClosedSprint> {
    return this.call('POST', `/${teamId}/sprints/current/close`);
  }

  setComment(teamId: string, sprintId: number, comment: string): Promise<SprintComment> {
    return this.call('PUT', `/${teamId}/sprints/${sprintId}/comment`, { comment });
  }

  saveFeeling(
    teamId: string,
    sprintId: number,
    pseudo: string,
    note: number | null,
  ): Promise<Feeling> {
    return this.call('PUT', `/${teamId}/sprints/${sprintId}/feelings`, { pseudo, note });
  }

  getSprintResults(teamId: string, sprintId: number): Promise<SprintResults> {
    return this.call('GET', `/${teamId}/sprints/${sprintId}/results`);
  }

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchFn(this.base + path, {
        method,
        cache: 'no-store',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      });
    } catch {
      throw new ApiError(MESSAGES.errors.unreachable, 0);
    }
    if (response.ok) {
      return (await response.json()) as T;
    }
    throw new ApiError(await detailOf(response), response.status);
  }
}

async function detailOf(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as { detail?: unknown };
    if (typeof problem.detail === 'string' && problem.detail) {
      return problem.detail;
    }
  } catch {
    // Corps illisible : message générique ci-dessous.
  }
  return MESSAGES.errors.unexpected;
}

/** Le message à afficher pour une erreur quelconque. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : MESSAGES.errors.unexpected;
}
