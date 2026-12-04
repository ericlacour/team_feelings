import { Injectable, InjectionToken, inject, signal } from '@angular/core';

import { APP_CONFIG } from '../config/app-config';

/** État du canal temps réel, affiché par l'écran équipe. */
export type SocketStatus = 'idle' | 'connecting' | 'open' | 'lost' | 'unknown-team';

/** Délais de reconnexion successifs (design D4), puis le dernier indéfiniment. */
export const RECONNECT_DELAYS_MS = [0, 1_000, 2_000, 4_000, 8_000, 10_000] as const;
/** Sans message du serveur pendant ce délai (il envoie `tick` toutes les 5 s), la connexion est perdue. */
export const LIVENESS_MS = 12_000;
/** Code de fermeture d'une équipe inconnue : pas de reconnexion. */
export const UNKNOWN_TEAM_CODE = 4404;

/** Fabrique de WebSocket (remplacée dans les tests). */
export const WEB_SOCKET = new InjectionToken<(url: string) => WebSocket>('WEB_SOCKET', {
  providedIn: 'root',
  factory: () => (url) => new WebSocket(url),
});

/**
 * Canal `/ws/teams/{teamId}` (design D4) : à chaque `teamChanged`, et à chaque reconnexion,
 * `onChange` est appelé pour que l'écran relise sa vue par REST. Silence de 12 s ou fermeture :
 * état `lost`, puis reconnexion après 0, 1, 2, 4, 8 s, puis toutes les 10 s.
 */
@Injectable({ providedIn: 'root' })
export class TeamSocket {
  private readonly wsBase = inject(APP_CONFIG).apiBaseUrl.replace(/^http/, 'ws');
  private readonly create = inject(WEB_SOCKET);
  private readonly statusSignal = signal<SocketStatus>('idle');

  readonly status = this.statusSignal.asReadonly();

  private socket: WebSocket | null = null;
  private teamId: string | null = null;
  private onChange: () => void = () => undefined;
  private attempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private livenessTimer: ReturnType<typeof setTimeout> | undefined;

  /** Ouvre le canal de l'équipe ; `onChange` est appelé à chaque changement à relire. */
  connect(teamId: string, onChange: () => void): void {
    this.disconnect();
    this.teamId = teamId;
    this.onChange = onChange;
    this.attempt = 0;
    this.open();
  }

  /** Ferme le canal, sans reconnexion (déconnexion de l'utilisateur). */
  disconnect(): void {
    this.teamId = null;
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.livenessTimer);
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
      socket.close();
    }
    this.statusSignal.set('idle');
  }

  private open(): void {
    if (!this.teamId) return;
    if (this.statusSignal() !== 'lost') this.statusSignal.set('connecting');
    const socket = this.create(`${this.wsBase}/ws/teams/${encodeURIComponent(this.teamId)}`);
    this.socket = socket;
    this.watchLiveness();
    socket.onmessage = (event: MessageEvent) => {
      this.watchLiveness();
      const message = parse(event.data);
      if (message?.type === 'teamChanged') {
        // Première notification après (re)connexion : l'état courant, coupure comprise.
        this.attempt = 0;
        this.statusSignal.set('open');
        this.onChange();
      }
    };
    socket.onclose = (event: CloseEvent) => {
      if (socket !== this.socket) return;
      if (event.code === UNKNOWN_TEAM_CODE) {
        this.socket = null;
        clearTimeout(this.livenessTimer);
        this.statusSignal.set('unknown-team');
        return;
      }
      this.lose();
    };
  }

  private watchLiveness(): void {
    clearTimeout(this.livenessTimer);
    this.livenessTimer = setTimeout(() => this.lose(), LIVENESS_MS);
  }

  /** Connexion perdue : message à l'écran et reconnexion différée. */
  private lose(): void {
    clearTimeout(this.livenessTimer);
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
      socket.close();
    }
    if (!this.teamId) return;
    this.statusSignal.set('lost');
    const delay = RECONNECT_DELAYS_MS[Math.min(this.attempt, RECONNECT_DELAYS_MS.length - 1)];
    this.attempt++;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.open(), delay);
  }
}

function parse(data: unknown): { type?: unknown } | null {
  if (typeof data !== 'string') return null;
  try {
    const value = JSON.parse(data) as unknown;
    return typeof value === 'object' && value !== null ? (value as { type?: unknown }) : null;
  } catch {
    return null;
  }
}
