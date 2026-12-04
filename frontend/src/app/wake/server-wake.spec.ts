import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FETCH } from '../api/team-api';
import { APP_CONFIG } from '../config/app-config';
import { ServerWake, WAKE_TIMINGS } from './server-wake';

/** Réponse de `/api/health` simulée : 200, autre statut, ou erreur réseau. */
type Answer = number | 'network-error';

describe('ServerWake (spec disponibilite-service)', () => {
  let answer: Answer;
  let calls: string[];
  let wake: ServerWake;

  /** Laisse s'exécuter les promesses en attente après avoir avancé l'horloge. */
  const advance = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    answer = 200;
    calls = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: APP_CONFIG, useValue: { apiBaseUrl: 'https://api.test' } },
        {
          provide: FETCH,
          useValue: vi.fn<typeof fetch>(async (input) => {
            calls.push(String(input));
            if (answer === 'network-error') throw new TypeError('Failed to fetch');
            return new Response('{}', { status: answer });
          }),
        },
      ],
    });
    wake = TestBed.inject(ServerWake);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('service déjà disponible : prêt avant 1 s, sans écran de réveil', async () => {
    wake.start();
    expect(wake.state()).toBe('checking');
    await advance(0);
    expect(wake.state()).toBe('ready');
    expect(calls).toEqual(['https://api.test/api/health']);
    await advance(WAKE_TIMINGS.showAfterMs);
    expect(wake.state()).toBe('ready');
  });

  it('service en veille 50 s : « réveil » après 1 s, puis prêt dès la réponse', async () => {
    answer = 'network-error';
    wake.start();
    await advance(WAKE_TIMINGS.showAfterMs - 1);
    expect(wake.state()).toBe('checking');
    await advance(1);
    expect(wake.state()).toBe('waking');

    answer = 503; // Render répond en erreur pendant le réveil : jamais affiché
    await advance(20_000);
    expect(wake.state()).toBe('waking');

    await advance(30_000 - WAKE_TIMINGS.showAfterMs);
    answer = 200;
    await advance(WAKE_TIMINGS.pollEveryMs);
    expect(wake.state()).toBe('ready');
  });

  it('interroge toutes les 3 s tant que le service ne répond pas', async () => {
    answer = 'network-error';
    wake.start();
    await advance(0);
    expect(calls).toHaveLength(1);
    await advance(WAKE_TIMINGS.pollEveryMs);
    expect(calls).toHaveLength(2);
    await advance(WAKE_TIMINGS.pollEveryMs * 3);
    expect(calls).toHaveLength(5);
  });

  it('aucune réponse au bout de 3 min : indisponible, plus aucune interrogation', async () => {
    answer = 500;
    wake.start();
    await advance(WAKE_TIMINGS.giveUpAfterMs - 1);
    expect(wake.state()).toBe('waking');
    await advance(1);
    expect(wake.state()).toBe('unavailable');

    const count = calls.length;
    await advance(WAKE_TIMINGS.giveUpAfterMs);
    expect(calls).toHaveLength(count);
    expect(wake.state()).toBe('unavailable');
  });

  it('nouvel essai réussi après « Le service ne répond pas. »', async () => {
    answer = 'network-error';
    wake.start();
    await advance(WAKE_TIMINGS.giveUpAfterMs);
    expect(wake.state()).toBe('unavailable');

    answer = 200;
    wake.start();
    expect(wake.state()).toBe('checking');
    await advance(0);
    expect(wake.state()).toBe('ready');
  });

  it('une interrogation sans réponse est abandonnée au bout de 10 s, puis recommencée', async () => {
    const fetchMock = TestBed.inject(FETCH) as ReturnType<typeof vi.fn<typeof fetch>>;
    let aborted = false;
    fetchMock.mockImplementationOnce(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) =>
          init!.signal!.addEventListener('abort', () => {
            aborted = true;
            reject(new DOMException('Aborted', 'AbortError'));
          }),
        ),
    );
    wake.start();
    await advance(WAKE_TIMINGS.requestTimeoutMs - 1);
    expect(aborted).toBe(false);
    await advance(1);
    expect(aborted).toBe(true);
    expect(wake.state()).toBe('waking');
    await advance(WAKE_TIMINGS.pollEveryMs);
    expect(wake.state()).toBe('ready');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('la réponse est lue en entier et son délai annulé : rien ne reste en suspens', async () => {
    const fetchMock = TestBed.inject(FETCH) as ReturnType<typeof vi.fn<typeof fetch>>;
    const response = new Response('{"status":"UP"}', { status: 200 });
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementationOnce(async (_input, init) => {
      signal = init?.signal ?? undefined;
      return response;
    });
    wake.start();
    await advance(0);
    expect(wake.state()).toBe('ready');
    expect(response.bodyUsed).toBe(true);
    await advance(WAKE_TIMINGS.requestTimeoutMs);
    expect(signal?.aborted).toBe(false);
  });

  it('une réponse arrivée après un nouvel essai ne concerne que la nouvelle attente', async () => {
    let release: (response: Response) => void = () => undefined;
    const fetchMock = TestBed.inject(FETCH) as ReturnType<typeof vi.fn<typeof fetch>>;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => (release = resolve)));
    wake.start(); // première attente : réponse retenue
    answer = 'network-error';
    wake.start(); // nouvel essai : le service ne répond pas encore
    release(new Response('{}', { status: 200 }));
    await advance(0);
    expect(wake.state()).toBe('checking');
  });
});
