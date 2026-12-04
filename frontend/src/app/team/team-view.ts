import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { ApiError, TeamApi, errorMessage } from '../api/team-api';
import { SprintResults, SprintSummary, TeamState } from '../api/models';
import { TeamSocket } from '../realtime/team-socket';
import { Session, SessionStore } from '../session/session-store';

export type MessageKind = '' | 'succes' | 'erreur';

/** Message de résultat d'une action, affiché dans un bloc. */
export interface Message {
  readonly text: string;
  readonly kind: MessageKind;
}

const NO_MESSAGE: Message = { text: '', kind: '' };

/**
 * État de l'écran équipe, en signaux (design D6) : vue de l'équipe pour le pseudo, et pour
 * l'animateur la liste des sprints et les résultats du sprint consulté. Relu après chaque action et
 * à chaque notification du canal temps réel (design D4).
 */
@Injectable()
export class TeamView {
  readonly api = inject(TeamApi);
  private readonly sessions = inject(SessionStore);
  private readonly socket = inject(TeamSocket);
  private readonly router = inject(Router);

  readonly session = this.sessions.session;
  readonly socketStatus = this.socket.status;
  readonly state = signal<TeamState | null>(null);
  readonly sprints = signal<readonly SprintSummary[]>([]);
  readonly results = signal<SprintResults | null>(null);
  /** Sprint consulté dans les Résultats (`null` : le sprint en cours). */
  readonly selectedSprintId = signal<number | null>(null);
  readonly pilotageMessage = signal<Message>(NO_MESSAGE);
  readonly feelingMessage = signal<Message>(NO_MESSAGE);
  private refreshing: Promise<void> | null = null;
  private again = false;

  get current(): Session {
    return this.session()!;
  }

  get isAnimator(): boolean {
    return this.session()?.role === 'animateur';
  }

  /** Première lecture, puis abonnement au canal de l'équipe. */
  async start(): Promise<void> {
    await this.refresh();
    if (this.session()) {
      this.socket.connect(this.current.teamId, () => void this.refresh());
    }
  }

  stop(): void {
    this.socket.disconnect();
  }

  logout(): void {
    this.stop();
    this.sessions.clear();
    void this.router.navigate(['/connexion']);
  }

  /** Relit la vue ; les relectures demandées pendant une relecture n'en font qu'une de plus. */
  refresh(): Promise<void> {
    if (this.refreshing) {
      this.again = true;
      return this.refreshing;
    }
    this.refreshing = (async () => {
      try {
        do {
          this.again = false;
          await this.load();
        } while (this.again);
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  private async load(): Promise<void> {
    const session = this.session();
    if (!session) return;
    try {
      this.state.set(await this.api.getTeamState(session.teamId, session.pseudo));
      await this.loadResults();
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        // Équipe introuvable : retour à la connexion.
        this.logout();
        return;
      }
      this.feelingMessage.set({ text: errorMessage(error), kind: 'erreur' });
    }
  }

  async selectSprint(sprintId: number): Promise<void> {
    this.selectedSprintId.set(sprintId);
    try {
      await this.loadResults();
    } catch (error) {
      this.pilotageMessage.set({ text: errorMessage(error), kind: 'erreur' });
    }
  }

  private async loadResults(): Promise<void> {
    if (!this.isAnimator) {
      this.sprints.set([]);
      this.results.set(null);
      return;
    }
    const teamId = this.current.teamId;
    const sprints = await this.api.listSprints(teamId);
    this.sprints.set(sprints);
    if (!sprints.length) {
      this.results.set(null);
      return;
    }
    if (!sprints.some((s) => s.sprintId === this.selectedSprintId())) {
      this.selectedSprintId.set(null);
    }
    const current = sprints.find((s) => s.current) ?? sprints[0];
    const shown = this.selectedSprintId() ?? current.sprintId;
    this.results.set(await this.api.getSprintResults(teamId, shown));
  }

  /** Exécute une action, affiche son erreur dans `message` ; vrai si elle a réussi. */
  async run(
    message: ReturnType<typeof signal<Message>>,
    action: () => Promise<string | null>,
  ): Promise<boolean> {
    try {
      const success = await action();
      if (success) message.set({ text: success, kind: 'succes' });
      return true;
    } catch (error) {
      message.set({ text: errorMessage(error), kind: 'erreur' });
      return false;
    }
  }

  clearMessages(): void {
    this.pilotageMessage.set(NO_MESSAGE);
    this.feelingMessage.set(NO_MESSAGE);
  }
}
