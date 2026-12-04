import { Injectable, InjectionToken, inject, signal } from '@angular/core';

export type Role = 'animateur' | 'membre';

/** Session du poste (design D1) : l'équipe rejointe, le pseudo et le rôle déclaré. */
export interface Session {
  readonly teamId: string;
  readonly team: string;
  readonly pseudo: string;
  readonly role: Role;
}

export const SESSION_KEY = 'team_feelings.session';

/** Stockage de la session (remplacé dans les tests). */
export const SESSION_STORAGE = new InjectionToken<Storage | null>('SESSION_STORAGE', {
  providedIn: 'root',
  factory: () => safeLocalStorage(),
});

/** `localStorage`, ou `null` s'il est bloqué (navigation privée stricte) : session en mémoire. */
export function safeLocalStorage(): Storage | null {
  try {
    const probe = '__team_feelings__';
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Session relue au démarrage, enregistrée à la connexion, effacée à la déconnexion. */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly storage = inject(SESSION_STORAGE);
  private readonly current = signal<Session | null>(read(this.storage));

  readonly session = this.current.asReadonly();

  save(session: Session): void {
    this.storage?.setItem(SESSION_KEY, JSON.stringify(session));
    this.current.set(session);
  }

  clear(): void {
    this.storage?.removeItem(SESSION_KEY);
    this.current.set(null);
  }
}

function read(storage: Storage | null): Session | null {
  try {
    const value = JSON.parse(storage?.getItem(SESSION_KEY) ?? 'null') as Partial<Session> | null;
    if (
      value &&
      typeof value.teamId === 'string' &&
      typeof value.team === 'string' &&
      typeof value.pseudo === 'string' &&
      value.pseudo !== '' &&
      (value.role === 'animateur' || value.role === 'membre')
    ) {
      return { teamId: value.teamId, team: value.team, pseudo: value.pseudo, role: value.role };
    }
  } catch {
    // Session illisible : on repart de l'écran de connexion.
  }
  return null;
}
