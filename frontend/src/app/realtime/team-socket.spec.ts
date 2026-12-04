import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { APP_CONFIG } from '../config/app-config';
import { LIVENESS_MS, TeamSocket, UNKNOWN_TEAM_CODE, WEB_SOCKET } from './team-socket';

/** WebSocket simulé : le test pilote les messages et la fermeture. */
class FakeSocket {
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  constructor(readonly url: string) {}
  close(): void {
    this.closed = true;
  }
  receive(message: unknown): void {
    this.onmessage?.({ data: JSON.stringify(message) } as MessageEvent);
  }
  serverClose(code: number): void {
    this.onclose?.({ code } as CloseEvent);
  }
}

describe('TeamSocket', () => {
  let sockets: FakeSocket[];
  let channel: TeamSocket;
  let changes: number;

  beforeEach(() => {
    vi.useFakeTimers();
    sockets = [];
    changes = 0;
    TestBed.configureTestingModule({
      providers: [
        { provide: APP_CONFIG, useValue: { apiBaseUrl: 'https://api.test' } },
        {
          provide: WEB_SOCKET,
          useValue: (url: string) => {
            const socket = new FakeSocket(url);
            sockets.push(socket);
            return socket as unknown as WebSocket;
          },
        },
      ],
    });
    channel = TestBed.inject(TeamSocket);
    channel.connect('Qm7tY2wR9pLk4XcV8bNz3D', () => changes++);
  });

  afterEach(() => {
    channel.disconnect();
    vi.useRealTimers();
  });

  const last = () => sockets[sockets.length - 1];

  it('ouvre le canal de l’équipe et relit la vue à chaque teamChanged', () => {
    expect(last().url).toBe('wss://api.test/ws/teams/Qm7tY2wR9pLk4XcV8bNz3D');
    expect(channel.status()).toBe('connecting');
    last().receive({ type: 'teamChanged', revision: 3 });
    expect(channel.status()).toBe('open');
    last().receive({ type: 'tick' });
    last().receive({ type: 'teamChanged', revision: 4 });
    expect(changes).toBe(2);
  });

  it('ignore un message illisible', () => {
    last().onmessage?.({ data: 'pas du json' } as MessageEvent);
    last().onmessage?.({ data: 42 } as unknown as MessageEvent);
    expect(changes).toBe(0);
  });

  it('se déclare déconnecté après 12 s de silence, puis se reconnecte et relit la vue', () => {
    last().receive({ type: 'teamChanged', revision: 1 });
    vi.advanceTimersByTime(LIVENESS_MS - 1);
    expect(channel.status()).toBe('open');
    vi.advanceTimersByTime(1);
    expect(channel.status()).toBe('lost');
    expect(sockets[0].closed).toBe(true);
    // Reconnexion immédiate (délai 0), lancée depuis le minuteur de vivacité.
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(2);
    expect(channel.status()).toBe('lost');
    last().receive({ type: 'teamChanged', revision: 5 });
    expect(channel.status()).toBe('open');
    expect(changes).toBe(2);
  });

  it('se reconnecte après 0, 1, 2, 4 et 8 s, puis toutes les 10 s', () => {
    for (const delay of [0, 1000, 2000, 4000, 8000, 10000, 10000]) {
      const count = sockets.length;
      last().serverClose(1006);
      if (delay > 0) {
        vi.advanceTimersByTime(delay - 1);
        expect(sockets).toHaveLength(count);
      }
      vi.advanceTimersByTime(delay > 0 ? 1 : 0);
      expect(sockets, `après ${delay} ms`).toHaveLength(count + 1);
    }
    expect(channel.status()).toBe('lost');
  });

  it('équipe inconnue (4404) : pas de reconnexion', () => {
    last().serverClose(UNKNOWN_TEAM_CODE);
    expect(channel.status()).toBe('unknown-team');
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);
  });

  it('la déconnexion ferme le canal sans reconnexion', () => {
    channel.disconnect();
    expect(sockets[0].closed).toBe(true);
    expect(channel.status()).toBe('idle');
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);
  });
});
