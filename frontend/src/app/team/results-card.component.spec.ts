import { describe, expect, it } from 'vitest';

import { FakeApi } from '../testing/fake-api';
import { open } from '../testing/render';

const ANIMATOR = { pseudo: 'Carole', role: 'animateur' as const };

async function team(setup: (api: FakeApi) => Promise<void>) {
  const api = new FakeApi();
  await setup(api);
  return open('/equipe', { api, session: ANIMATOR });
}

const options = (el: HTMLElement) =>
  [...el.querySelectorAll('#resultats-sprint option')].map((o) => o.textContent!.trim());

describe('Résultats (spec resultats-sprint)', () => {
  it('Membre connecté : aucun bloc Résultats', async () => {
    const api = new FakeApi();
    await api.openSprint(api.teamId, 'Sprint 12');
    const screen = await open('/equipe', { api });
    expect(screen.q('#bloc-resultats')).toBeNull();
    expect(screen.api.getSprintResults).not.toHaveBeenCalled();
  });

  it('Aucun sprint : message dédié, pas de liste', async () => {
    const screen = await open('/equipe', { session: ANIMATOR });
    expect(screen.text('#resultats-vide')).toBe('Aucun sprint n’a encore été ouvert.');
    expect(screen.q<HTMLSelectElement>('#resultats-sprint')!.hidden).toBe(true);
  });

  it('Aucun vote : message, sans moyenne ni répartition', async () => {
    const screen = await team(async (api) => void (await api.openSprint(api.teamId, 'Sprint 12')));
    expect(screen.text('#resultats-vide')).toBe('Aucun vote enregistré pour ce sprint.');
    expect(screen.q('#resultats-contenu')).toBeNull();
  });

  it('Sprint ouvert avec 4 votes : nombre de votes et votants, rien de chiffré', async () => {
    const screen = await team(async (api) => {
      await api.openSprint(api.teamId, 'Sprint 12');
      api.votes(['Bob', 3], ['alice', 4], ['Carole', 4], ['Dan', 5]);
    });
    expect(screen.text('#resultats-attente-message')).toBe(
      "4 votes pour l'instant. Les résultats s'afficheront à la clôture du sprint, à partir de 3 votes.",
    );
    expect(screen.text('#resultats-attente-votants')).toBe('Ont voté : alice, Bob, Carole, Dan');
    expect(screen.q('#resultats-moyenne')).toBeNull();
    expect(screen.q('#resultats-humeur')).toBeNull();
    expect(screen.q('#resultats-jetons')).toBeNull();
    expect(screen.q('#resultats-tendance')).toBeNull();
  });

  it('Deux votes, sprint clos : résultats non affichés ; conversion sous le seuil', async () => {
    const screen = await team(async (api) => {
      await api.openSprint(api.teamId, 'Sprint 12');
      api.scale = 10;
      api.votes(['Alice', 4, 5], ['Carole', 7]);
      await api.closeSprint(api.teamId);
    });
    expect(screen.text('#resultats-attente-message')).toBe(
      'Sprint clos avec 2 votes : résultats non affichés (3 votes minimum).',
    );
    expect(screen.text('#resultats-attente-votants')).toBe('Ont voté : Alice, Carole');
    expect(screen.text('#resultats-attente-conversion')).toBe(
      '1 note convertie depuis une autre échelle',
    );
  });

  it('Clôture d’un sprint au seuil : jauge, moyenne « 4,0 sur 5 », humeur, jetons, votants', async () => {
    const screen = await team(async (api) => {
      await api.openSprint(api.teamId, 'Sprint 12');
      api.votes(['Alice', 3], ['Bob', 4], ['Carole', 4], ['Dan', 5]);
      await api.closeSprint(api.teamId);
    });
    expect(screen.text('#resultats-moyenne')).toBe('4,0');
    expect(screen.text('#resultats-sur')).toBe('sur 5');
    expect(screen.text('#resultats-votes')).toBe('4 votes');
    expect(screen.text('#resultats-humeur')).toBe('Bonne humeur');
    expect(screen.q('#resultats-humeur')!.style.background).not.toBe('');
    expect(screen.q('#resultats-conversion')).toBeNull();
    const labels = [...screen.el.querySelectorAll('#resultats-jetons .visuellement-cache')].map(
      (e) => e.textContent,
    );
    expect(labels).toEqual([
      'note 1 : 0 vote',
      'note 2 : 0 vote',
      'note 3 : 1 vote',
      'note 4 : 2 votes',
      'note 5 : 1 vote',
    ]);
    expect(screen.el.querySelectorAll('#resultats-jetons .jeton')).toHaveLength(4);
    expect(screen.el.querySelectorAll('#resultats-jetons .jeton-vide')).toHaveLength(2);
    expect(screen.text('#resultats-votants')).toBe('Ont voté : Alice, Bob, Carole, Dan');
    expect(screen.el.querySelectorAll('#resultats-arc .jauge-borne')).toHaveLength(2);
    expect(options(screen.el)).toEqual(['Sprint 12 (clos)']);
  });

  it('Pile de jetons : 6 votes sur la note 6 de 7 → 4 jetons et « +2 »', async () => {
    const screen = await team(async (api) => {
      api.scale = 7;
      await api.openSprint(api.teamId, 'Sprint 12');
      api.votes(...Array.from({ length: 6 }, (_, i) => [`P${i}`, 6] as [string, number]));
      await api.closeSprint(api.teamId);
    });
    const sixth = screen.el.querySelectorAll('#resultats-jetons li')[5];
    expect(sixth.querySelectorAll('.jeton')).toHaveLength(4);
    expect(sixth.querySelector('.jeton-plus')!.textContent).toBe('+2');
    expect(sixth.querySelector('.visuellement-cache')!.textContent).toBe('note 6 : 6 votes');
  });

  it('Tendance « ▲ +1,2 » et choix d’un sprint précédent', async () => {
    const screen = await team(async (api) => {
      api.scale = 10;
      await api.openSprint(api.teamId, 'Sprint 1');
      api.votes(['A', 6], ['B', 6], ['C', 7]);
      await api.openSprint(api.teamId, 'Sprint 2');
      api.votes(['A', 7], ['B', 8], ['C', 7], ['D', 8]);
      await api.closeSprint(api.teamId);
    });
    expect(options(screen.el)).toEqual(['Sprint 2 (clos)', 'Sprint 1']);
    expect(screen.text('#resultats-tendance')).toBe('▲ +1,2');
    expect(screen.q('#resultats-tendance')!.getAttribute('aria-label')).toBe(
      'Hausse de 1,2 par rapport à Sprint 1 (6,3)',
    );
    expect(screen.q('#resultats-tendance')!.classList).toContain('tendance-hausse');

    const select = screen.q<HTMLSelectElement>('#resultats-sprint')!;
    select.value = String(screen.api.sprints[0].sprintId);
    select.dispatchEvent(new Event('change'));
    await screen.settle();
    expect(screen.text('#resultats-moyenne')).toBe('6,3');
    expect(screen.q('#resultats-tendance')).toBeNull();
    expect(screen.text('#titre-ressenti')).toBe('Sprint 2');
  });

  it('Vote depuis un autre poste : notification, votes et votants mis à jour', async () => {
    const screen = await team(async (api) => {
      await api.openSprint(api.teamId, 'Sprint 12');
      api.votes(['Alice', 3], ['Dan', 4]);
    });
    expect(screen.text('#resultats-attente-message')).toMatch(/^2 votes/);
    screen.api.votes(['Bob', 5]);
    screen.socket.onChange();
    await screen.settle();
    expect(screen.text('#resultats-attente-message')).toMatch(/^3 votes/);
    expect(screen.text('#resultats-attente-votants')).toBe('Ont voté : Alice, Bob, Dan');
  });

  it('Clôture depuis un autre poste : résultats chiffrés sans action', async () => {
    const screen = await team(async (api) => {
      await api.openSprint(api.teamId, 'Sprint 12');
      api.votes(['Alice', 3], ['Bob', 4], ['Dan', 5]);
    });
    expect(options(screen.el)).toEqual(['Sprint 12 (en cours)']);
    await screen.api.closeSprint(screen.api.teamId);
    screen.socket.onChange();
    await screen.settle();
    expect(screen.text('#resultats-moyenne')).toBe('4,0');
  });

  it('Erreur au choix d’un sprint : message dans le Pilotage', async () => {
    const screen = await team(async (api) => void (await api.openSprint(api.teamId, 'Sprint 12')));
    screen.api.getSprintResults.mockRejectedValueOnce(new Error('réseau'));
    const select = screen.q<HTMLSelectElement>('#resultats-sprint')!;
    select.dispatchEvent(new Event('change'));
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe('Une erreur inattendue est survenue.');
  });
});
