import { describe, expect, it } from 'vitest';

import { SESSION_KEY } from '../session/session-store';
import { FakeApi } from '../testing/fake-api';
import { open, submit, type } from '../testing/render';

describe('Écran de connexion (spec connexion)', () => {
  async function login(pseudo: string, team: string, animator = false, api?: FakeApi) {
    const screen = await open('/connexion', { session: null, api });
    type(screen.q('#connexion-pseudo'), pseudo);
    type(screen.q('#connexion-equipe'), team);
    screen.q<HTMLInputElement>('#connexion-animateur')!.checked = animator;
    submit(screen.q('#form-connexion'));
    await screen.settle();
    return screen;
  }

  it('Connexion réussie : « Alice » rejoint « Licorne » et arrive sur l’écran équipe', async () => {
    const screen = await login(' Alice ', 'Licorne');
    expect(screen.api.joinTeam).toHaveBeenCalledWith('Licorne');
    expect(screen.text('#equipe-nom')).toBe('Équipe Licorne');
    expect(screen.text('#equipe-pseudo')).toBe('Alice');
    expect(JSON.parse(screen.storage.getItem(SESSION_KEY)!)).toEqual({
      teamId: screen.api.teamId,
      team: 'Licorne',
      pseudo: 'Alice',
      role: 'membre',
    });
  });

  it('Pseudo manquant : connexion refusée avec un message', async () => {
    const screen = await login('   ', 'Licorne');
    expect(screen.text('#connexion-message')).toBe('Le pseudo est obligatoire.');
    expect(screen.api.joinTeam).not.toHaveBeenCalled();
    expect(document.activeElement?.id).toBe('connexion-pseudo');
  });

  it('Équipe manquante : connexion refusée avec un message', async () => {
    const screen = await login('Alice', '');
    expect(screen.text('#connexion-message')).toBe('Le nom d’équipe est obligatoire.');
    expect(screen.api.joinTeam).not.toHaveBeenCalled();
  });

  it('Pseudo ou équipe trop long : saisie limitée à 40 caractères, refus du système affiché', async () => {
    const refused = await login('Alice', 'x'.repeat(41));
    expect(refused.q('#connexion-pseudo')!.getAttribute('maxlength')).toBe('40');
    expect(refused.q('#connexion-equipe')!.getAttribute('maxlength')).toBe('40');
    expect(refused.text('#connexion-message')).toBe(
      "Le nom d'équipe ne doit pas dépasser 40 caractères.",
    );
  });

  it('Connexion en tant qu’animateur : rôle affiché et blocs Pilotage et Résultats', async () => {
    const screen = await login('Carole', 'Licorne', true);
    expect(screen.text('#equipe-role')).toBe('Animateur');
    expect(screen.q('#bloc-pilotage')).not.toBeNull();
    expect(screen.q('#bloc-resultats')).not.toBeNull();
  });

  it('Connexion en tant que membre (par défaut) : ni Pilotage ni Résultats', async () => {
    const screen = await login('Alice', 'Licorne');
    expect(screen.text('#equipe-role')).toBe('Membre');
    expect(screen.q('#bloc-pilotage')).toBeNull();
    expect(screen.q('#bloc-resultats')).toBeNull();
  });

  it('Webservice injoignable : message sur l’écran de connexion', async () => {
    const api = new FakeApi();
    api.joinTeam.mockRejectedValueOnce(new Error('réseau'));
    const screen = await login('Alice', 'Licorne', false, api);
    expect(screen.text('#connexion-message')).toBe('Une erreur inattendue est survenue.');
    expect(screen.q('#vue-connexion')).not.toBeNull();
  });

  it('Rechargement de la page : la session enregistrée mène à l’écran équipe', async () => {
    const screen = await open('/connexion', { session: { pseudo: 'Bob', role: 'animateur' } });
    expect(screen.text('#equipe-pseudo')).toBe('Bob');
    expect(screen.text('#equipe-role')).toBe('Animateur');
  });

  it('Sans session, l’écran équipe renvoie à la connexion', async () => {
    const screen = await open('/equipe', { session: null });
    expect(screen.q('#vue-connexion')).not.toBeNull();
  });

  it('Déconnexion : retour à la connexion, session effacée, canal fermé', async () => {
    const screen = await open('/equipe');
    screen.q('#bouton-deconnexion')!.click();
    await screen.settle();
    expect(screen.q('#vue-connexion')).not.toBeNull();
    expect(screen.storage.getItem(SESSION_KEY)).toBeNull();
    expect(screen.socket.status()).toBe('idle');
  });

  it('Équipe disparue au rechargement : retour à la connexion', async () => {
    const api = new FakeApi();
    api.exists = false;
    const screen = await open('/equipe', { api });
    expect(screen.q('#vue-connexion')).not.toBeNull();
    expect(screen.storage.getItem(SESSION_KEY)).toBeNull();
  });
});
