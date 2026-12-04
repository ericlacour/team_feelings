import { describe, expect, it } from 'vitest';

import { FakeApi } from '../testing/fake-api';
import { open, submit } from '../testing/render';

/** Équipe avec « Sprint 12 » ouvert. */
async function withSprint(setup: (api: FakeApi) => void = () => undefined) {
  const api = new FakeApi();
  await api.openSprint(api.teamId, 'Sprint 12');
  setup(api);
  return api;
}

const notes = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLInputElement>('#ressenti-notes input')].map((i) => Number(i.value));

describe('Mon ressenti (spec ressenti-sprint)', () => {
  it('Saisie réussie : 4 sur 5 enregistré, confirmation affichée', async () => {
    const screen = await open('/equipe', { api: await withSprint() });
    expect(screen.text('#surtitre-ressenti')).toBe('Sprint en cours');
    expect(screen.text('#titre-ressenti')).toBe('Sprint 12');
    screen.q<HTMLInputElement>('#note-4')!.click();
    submit(screen.q('#form-ressenti'));
    await screen.settle();
    expect(screen.api.saveFeeling).toHaveBeenCalledWith(screen.api.teamId, 11, 'Alice', 4);
    expect(screen.text('#ressenti-message')).toBe('Merci ! Ressenti enregistré : 4 sur 5.');
    expect(screen.q('#ressenti-message')!.classList).toContain('succes');
    expect(screen.q('#ressenti-actuel')).toBeNull();
  });

  it('Notes proposées selon l’échelle : exactement 1 à 7, avec un libellé accessible', async () => {
    const screen = await open('/equipe', { api: await withSprint((api) => (api.scale = 7)) });
    expect(notes(screen.el)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(screen.q('label[for="note-7"]')!.getAttribute('aria-label')).toBe('7 sur 7');
  });

  it('Validation sans note : refus et message', async () => {
    const screen = await open('/equipe', { api: await withSprint() });
    submit(screen.q('#form-ressenti'));
    await screen.settle();
    expect(screen.text('#ressenti-message')).toBe('Choisissez une note avant de valider.');
    expect(screen.q('#ressenti-message')!.classList).toContain('erreur');
  });

  it('Retour d’un membre ayant déjà noté : note actuelle affichée et présélectionnée', async () => {
    const api = await withSprint((a) => a.votes(['Alice', 4], ['Bob', 1]));
    const screen = await open('/equipe', { api });
    expect(screen.text('#ressenti-actuel')).toBe('Votre note actuelle : 4 sur 5');
    expect(screen.q<HTMLInputElement>('#note-4')!.checked).toBe(true);
  });

  it('Notes des autres membres : la note de Bob n’apparaît nulle part', async () => {
    const api = await withSprint((a) => a.votes(['Bob', 1]));
    const screen = await open('/equipe', { api });
    expect(screen.q('#ressenti-actuel')).toBeNull();
    expect(screen.el.textContent).not.toContain('Bob');
    expect([...screen.el.querySelectorAll<HTMLInputElement>('input:checked')]).toHaveLength(0);
  });

  it('Note saisie sur une autre échelle : affichée, mais pas présélectionnée', async () => {
    const api = await withSprint((a) => {
      a.votes(['Alice', 4, 5]);
      a.scale = 10;
    });
    const screen = await open('/equipe', { api });
    expect(screen.text('#ressenti-actuel')).toBe('Votre note actuelle : 4 sur 5');
    expect(screen.q<HTMLInputElement>('#note-4')!.checked).toBe(false);
  });

  it('Équipe sans sprint : message d’attente pour le membre, aucune note', async () => {
    const screen = await open('/equipe');
    expect(screen.text('#titre-ressenti')).toBe('Aucun sprint');
    expect(screen.text('#aucun-sprint')).toBe(
      'Aucun sprint n’est ouvert pour le moment. Attendez que l’animateur ouvre le sprint.',
    );
    expect(screen.q('#form-ressenti')).toBeNull();
  });

  it('Équipe sans sprint, vue par l’animateur : renvoi vers le Pilotage', async () => {
    const screen = await open('/equipe', { session: { role: 'animateur' } });
    expect(screen.text('#aucun-sprint')).toContain('Ouvrez un sprint dans le bloc Pilotage.');
  });

  it('Animateur qui note le sprint : mêmes règles qu’un membre', async () => {
    const screen = await open('/equipe', {
      api: await withSprint(),
      session: { pseudo: 'Carole', role: 'animateur' },
    });
    screen.q<HTMLInputElement>('#note-3')!.click();
    submit(screen.q('#form-ressenti'));
    await screen.settle();
    expect(screen.text('#ressenti-message')).toBe('Merci ! Ressenti enregistré : 3 sur 5.');
  });

  it('Commentaire de l’animateur en lecture seule pour le membre', async () => {
    const api = await withSprint((a) => (a.current!.comment = 'Bonne livraison'));
    const screen = await open('/equipe', { api });
    expect(screen.text('.commentaire-libelle')).toBe('Le mot de l’animateur');
    expect(screen.text('#commentaire-lecture-texte')).toBe('Bonne livraison');
    expect(screen.q('textarea')).toBeNull();
  });

  it('Membre sur un sprint clos : sa note en lecture seule, plus de saisie', async () => {
    const api = await withSprint((a) => {
      a.votes(['Alice', 4]);
      a.current!.closed = true;
    });
    const screen = await open('/equipe', { api });
    expect(screen.text('#surtitre-ressenti')).toBe('Sprint clos');
    expect(screen.text('#sprint-clos')).toBe(
      'Ce sprint est clos : les votes sont figés. Votre note : 4 sur 5. Attendez que l’animateur ouvre le prochain sprint.',
    );
    expect(screen.q('#form-ressenti')).toBeNull();
  });

  it('Membre n’ayant pas voté, sprint clos : pas de note', async () => {
    const api = await withSprint((a) => (a.current!.closed = true));
    const screen = await open('/equipe', { api, session: { role: 'animateur' } });
    expect(screen.text('#sprint-clos')).toBe(
      'Ce sprint est clos : les votes sont figés. Ouvrez le prochain sprint dans le bloc Pilotage.',
    );
  });

  it('Vote envoyé après la clôture : refus affiché, puis écran du sprint clos', async () => {
    const screen = await open('/equipe', { api: await withSprint() });
    screen.api.current!.closed = true;
    screen.q<HTMLInputElement>('#note-2')!.click();
    submit(screen.q('#form-ressenti'));
    await screen.settle();
    expect(screen.text('#ressenti-message')).toBe(
      'Le sprint « Sprint 12 » est clos : les votes ne sont plus modifiables.',
    );
    screen.socket.onChange();
    await screen.settle();
    expect(screen.q('#sprint-clos')).not.toBeNull();
  });

  it('Clôture vue depuis un autre poste : notification, puis écran du sprint clos', async () => {
    const screen = await open('/equipe', { api: await withSprint() });
    expect(screen.q('#form-ressenti')).not.toBeNull();
    await screen.api.closeSprint(screen.api.teamId);
    screen.socket.onChange();
    await screen.settle();
    expect(screen.q('#form-ressenti')).toBeNull();
    expect(screen.text('#surtitre-ressenti')).toBe('Sprint clos');
  });

  it('Connexion perdue : message affiché, puis retiré une fois rétablie', async () => {
    const screen = await open('/equipe');
    screen.socket.status.set('lost');
    await screen.settle();
    expect(screen.text('#connexion-perdue')).toBe('Connexion perdue, reconnexion en cours…');
    screen.socket.status.set('open');
    await screen.settle();
    expect(screen.text('#connexion-perdue')).toBe('');
  });

  it('Erreur de lecture de l’état : message dans le bloc ressenti', async () => {
    const api = await withSprint();
    const screen = await open('/equipe', { api });
    api.getTeamState.mockRejectedValueOnce(new Error('réseau'));
    screen.socket.onChange();
    await screen.settle();
    expect(screen.text('#ressenti-message')).toBe('Une erreur inattendue est survenue.');
  });
});
