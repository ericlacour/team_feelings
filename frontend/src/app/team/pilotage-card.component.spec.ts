import { afterEach, describe, expect, it, vi } from 'vitest';

import { FakeApi } from '../testing/fake-api';
import { open, submit, type } from '../testing/render';

const ANIMATOR = { pseudo: 'Carole', role: 'animateur' as const };

async function animator(setup: (api: FakeApi) => Promise<void> | void = () => undefined) {
  const api = new FakeApi();
  await setup(api);
  return open('/equipe', { api, session: ANIMATOR });
}

const sprint12 = async (api: FakeApi) => void (await api.openSprint(api.teamId, 'Sprint 12'));

describe('Pilotage (spec pilotage-sprint)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('Modification valide de l’échelle : 10, message, notes 1 à 10', async () => {
    const screen = await animator(sprint12);
    expect(screen.q<HTMLInputElement>('#echelle-valeur')!.value).toBe('5');
    type(screen.q('#echelle-valeur'), '10');
    submit(screen.q('#form-echelle'));
    await screen.settle();
    expect(screen.api.setScale).toHaveBeenCalledWith(screen.api.teamId, 10);
    expect(screen.text('#pilotage-message')).toBe('Échelle enregistrée : de 1 à 10.');
    expect(screen.el.querySelectorAll('#ressenti-notes input')).toHaveLength(10);
  });

  it.each(['2', '11', ''])('Valeur hors bornes « %s » : refus et message', async (value) => {
    const screen = await animator();
    type(screen.q('#echelle-valeur'), value);
    submit(screen.q('#form-echelle'));
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe(
      "L'échelle doit être un nombre entier compris entre 3 et 10.",
    );
    expect(screen.q('#pilotage-message')!.classList).toContain('erreur');
  });

  it('Un membre ne peut ni régler l’échelle, ni ouvrir, ni commenter, ni clore', async () => {
    const api = new FakeApi();
    await sprint12(api);
    const screen = await open('/equipe', { api });
    expect(screen.q('#bloc-pilotage')).toBeNull();
    expect(screen.q('#echelle-valeur')).toBeNull();
    expect(screen.q('#bouton-cloture')).toBeNull();
    expect(screen.q('#commentaire-texte')).toBeNull();
  });

  it('Ouverture d’un nouveau sprint : sprint en cours, champ vidé, libellé limité à 30', async () => {
    const screen = await animator();
    expect(screen.q('#sprint-libelle')!.getAttribute('maxlength')).toBe('30');
    type(screen.q('#sprint-libelle'), 'Sprint 12');
    submit(screen.q('#form-sprint'));
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe('« Sprint 12 » est le sprint en cours.');
    expect(screen.text('#titre-ressenti')).toBe('Sprint 12');
    expect(screen.q<HTMLInputElement>('#sprint-libelle')!.value).toBe('');
  });

  it('Le sprint précédent est clos automatiquement : message des deux libellés', async () => {
    const screen = await animator(
      async (api) => void (await api.openSprint(api.teamId, 'Sprint 11')),
    );
    type(screen.q('#sprint-libelle'), 'Sprint 12');
    submit(screen.q('#form-sprint'));
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe(
      '« Sprint 11 » est clos et « Sprint 12 » est le sprint en cours.',
    );
  });

  it('Libellé vide, libellé d’un sprint clos : refus avec le message du webservice', async () => {
    const screen = await animator(async (api) => {
      await api.openSprint(api.teamId, 'Sprint 11');
      await api.openSprint(api.teamId, 'Sprint 12');
    });
    submit(screen.q('#form-sprint'));
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe('Le libellé du sprint est obligatoire.');
    type(screen.q('#sprint-libelle'), 'sprint 11');
    submit(screen.q('#form-sprint'));
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe(
      'Le sprint « Sprint 11 » existe déjà et il est clos : choisissez un autre libellé.',
    );
    expect(screen.text('#titre-ressenti')).toBe('Sprint 12');
  });

  it('Saisie du commentaire : compteur, enregistrement, effacement', async () => {
    const screen = await animator(sprint12);
    const textarea = screen.q<HTMLTextAreaElement>('#commentaire-texte')!;
    expect(textarea.getAttribute('maxlength')).toBe('200');
    expect(screen.text('#commentaire-compteur')).toBe('200 caractères restants');
    type(textarea, 'x'.repeat(150));
    await screen.settle();
    expect(screen.text('#commentaire-compteur')).toBe('50 caractères restants');
    type(textarea, 'x'.repeat(199));
    await screen.settle();
    expect(screen.text('#commentaire-compteur')).toBe('1 caractère restant');
    type(textarea, ' Bonne livraison malgré les absences ');
    submit(screen.q('#form-commentaire'));
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe('Commentaire enregistré.');
    expect(screen.api.current!.comment).toBe('Bonne livraison malgré les absences');
    type(textarea, '  ');
    submit(screen.q('#form-commentaire'));
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe('Commentaire effacé.');
  });

  it('Commentaire trop long reçu par le système : message de la limite', async () => {
    const screen = await animator(sprint12);
    type(screen.q('#commentaire-texte'), 'c'.repeat(201));
    submit(screen.q('#form-commentaire'));
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe(
      'Le commentaire ne doit pas dépasser 200 caractères.',
    );
  });

  it('Commentaire après la clôture : toujours possible', async () => {
    const screen = await animator(async (api) => {
      await sprint12(api);
      await api.closeSprint(api.teamId);
    });
    expect(screen.q<HTMLTextAreaElement>('#commentaire-texte')!.disabled).toBe(false);
    type(screen.q('#commentaire-texte'), 'Synthèse de la rétro');
    submit(screen.q('#form-commentaire'));
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe('Commentaire enregistré.');
  });

  it('Aucun sprint ouvert : commentaire et clôture indisponibles', async () => {
    const screen = await animator();
    const textarea = screen.q<HTMLTextAreaElement>('#commentaire-texte')!;
    expect(textarea.disabled).toBe(true);
    expect(textarea.placeholder).toBe('Ouvrez d’abord un sprint pour saisir un commentaire.');
    expect(screen.q<HTMLButtonElement>('#commentaire-bouton')!.disabled).toBe(true);
    expect(screen.q<HTMLButtonElement>('#bouton-cloture')!.disabled).toBe(true);
    submit(screen.q('#form-commentaire'));
    await screen.settle();
    expect(screen.api.setComment).not.toHaveBeenCalled();
  });

  it('Clôture confirmée : texte de confirmation, sprint clos, message', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const screen = await animator(async (api) => {
      await sprint12(api);
      api.votes(['Alice', 3], ['Bob', 4], ['Dan', 4], ['Eve', 5]);
    });
    screen.q('#bouton-cloture')!.click();
    await screen.settle();
    expect(confirm).toHaveBeenCalledWith(
      'Clore « Sprint 12 » ? Les votes seront figés et les résultats affichés. Cette action est définitive.',
    );
    expect(screen.text('#pilotage-message')).toBe('« Sprint 12 » est clos.');
    expect(screen.text('#surtitre-ressenti')).toBe('Sprint clos');
    expect(screen.text('#titre-ressenti')).toBe('Sprint 12');
    expect(screen.q<HTMLButtonElement>('#bouton-cloture')!.disabled).toBe(true);
  });

  it('Clôture annulée : le sprint reste ouvert', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const screen = await animator(sprint12);
    screen.q('#bouton-cloture')!.click();
    await screen.settle();
    expect(screen.api.closeSprint).not.toHaveBeenCalled();
    expect(screen.text('#pilotage-message')).toBe('');
    expect(screen.text('#surtitre-ressenti')).toBe('Sprint en cours');
  });

  it('Confirmation sous le seuil d’anonymat : 2 votes, résultats jamais affichés', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const screen = await animator(async (api) => {
      await sprint12(api);
      api.votes(['Alice', 3], ['Bob', 4]);
    });
    screen.q('#bouton-cloture')!.click();
    await screen.settle();
    expect(confirm).toHaveBeenCalledWith(
      'Clore « Sprint 12 » ? Avec 2 votes, les résultats ne seront jamais affichés (3 votes minimum). Cette action est définitive.',
    );
  });

  it('Clôture refusée par le webservice : message', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const screen = await animator(sprint12);
    screen.api.closeSprint.mockRejectedValueOnce(new Error('réseau'));
    screen.q('#bouton-cloture')!.click();
    await screen.settle();
    expect(screen.text('#pilotage-message')).toBe('Une erreur inattendue est survenue.');
  });
});
