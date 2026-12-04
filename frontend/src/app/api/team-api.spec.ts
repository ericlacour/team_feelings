import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { APP_CONFIG } from '../config/app-config';
import { ApiError, FETCH, TeamApi, errorMessage } from './team-api';

/** Exemples du contrat (`contract/examples/team/licorne.json`, `problem/conflict-sprint-closed.json`). */
const TEAM = '{"teamId": "Qm7tY2wR9pLk4XcV8bNz3D", "name": "Licorne", "scale": 5}';
const CONFLICT =
  '{"type": "about:blank", "title": "Conflict", "status": 409, "detail": "Le sprint « Sprint 12 » est clos : les votes ne sont plus modifiables."}';

function setup(response: () => Promise<Response>) {
  const fetchFn = vi.fn<typeof fetch>(() => response());
  TestBed.configureTestingModule({
    providers: [
      { provide: APP_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FETCH, useValue: fetchFn },
    ],
  });
  return { api: TestBed.inject(TeamApi), fetchFn };
}

const json = (body: string, status = 200, type = 'application/json') =>
  Promise.resolve(new Response(body, { status, headers: { 'Content-Type': type } }));

describe('TeamApi', () => {
  it('appelle chaque route du contrat avec la bonne méthode et le bon corps', async () => {
    const { api, fetchFn } = setup(() => json('{}'));
    await api.joinTeam('Licorne');
    await api.getTeamState('T', 'Alice Dupont');
    await api.setScale('T', 7);
    await api.listSprints('T');
    await api.openSprint('T', 'Sprint 12');
    await api.closeSprint('T');
    await api.setComment('T', 12, 'Bravo');
    await api.saveFeeling('T', 12, 'Alice', 4);
    await api.getSprintResults('T', 12);
    const calls = fetchFn.mock.calls.map(([url, init]) => [init?.method, url, init?.body ?? null]);
    expect(calls).toEqual([
      ['PUT', 'http://api.test/api/teams', '{"name":"Licorne"}'],
      ['GET', 'http://api.test/api/teams/T/state?pseudo=Alice%20Dupont', null],
      ['PUT', 'http://api.test/api/teams/T/scale', '{"scale":7}'],
      ['GET', 'http://api.test/api/teams/T/sprints', null],
      ['POST', 'http://api.test/api/teams/T/sprints', '{"label":"Sprint 12"}'],
      ['POST', 'http://api.test/api/teams/T/sprints/current/close', null],
      ['PUT', 'http://api.test/api/teams/T/sprints/12/comment', '{"comment":"Bravo"}'],
      ['PUT', 'http://api.test/api/teams/T/sprints/12/feelings', '{"pseudo":"Alice","note":4}'],
      ['GET', 'http://api.test/api/teams/T/sprints/12/results', null],
    ]);
  });

  it('renvoie la réponse du contrat', async () => {
    const { api } = setup(() => json(TEAM));
    expect((await api.joinTeam('Licorne')).scale).toBe(5);
  });

  it('lève le detail d’une réponse problem+json', async () => {
    const { api } = setup(() => json(CONFLICT, 409, 'application/problem+json'));
    const error = await api.saveFeeling('T', 12, 'Alice', 4).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(409);
    expect(errorMessage(error)).toBe(
      'Le sprint « Sprint 12 » est clos : les votes ne sont plus modifiables.',
    );
  });

  it('donne un message générique pour une erreur sans detail', async () => {
    const { api } = setup(() => json('pas du json', 500, 'text/plain'));
    await expect(api.listSprints('T')).rejects.toThrow('Une erreur inattendue est survenue.');
  });

  it('signale un webservice injoignable', async () => {
    const { api } = setup(() => Promise.reject(new TypeError('Failed to fetch')));
    const error = (await api.listSprints('T').catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(0);
    expect(error.message).toContain('Le webservice ne répond pas');
  });

  it('a un message générique pour une erreur inconnue', () => {
    expect(errorMessage(new Error('boom'))).toBe('Une erreur inattendue est survenue.');
  });
});
