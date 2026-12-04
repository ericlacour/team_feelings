import { Injectable, inject, signal } from '@angular/core';

import { FETCH } from '../api/team-api';
import { APP_CONFIG } from '../config/app-config';

/**
 * Attente du réveil du webservice à l'ouverture (spec `disponibilite-service`, design D3) :
 * - `checking` : première seconde, rien d'affiché pour éviter un flash ;
 * - `waking` : « Réveil du service… » ;
 * - `unavailable` : « Le service ne répond pas. », au bout de 3 minutes ;
 * - `ready` : `/api/health` a répondu 200, la page demandée s'affiche.
 */
export type WakeState = 'checking' | 'waking' | 'unavailable' | 'ready';

export const WAKE_TIMINGS = {
  /** Délai avant d'afficher l'écran de réveil. */
  showAfterMs: 1_000,
  /** Intervalle entre deux interrogations. */
  pollEveryMs: 3_000,
  /** Durée maximale d'une interrogation. */
  requestTimeoutMs: 10_000,
  /** Au-delà, le service est déclaré indisponible. */
  giveUpAfterMs: 180_000,
} as const;

/**
 * Interroge `/api/health` jusqu'à une réponse 200. Une erreur réseau, un délai dépassé ou une autre
 * réponse (Render peut retenir la requête ou renvoyer une erreur pendant le réveil) n'est jamais
 * affiché : l'interrogation recommence.
 */
@Injectable({ providedIn: 'root' })
export class ServerWake {
  private readonly fetchFn = inject(FETCH);
  private readonly url = `${inject(APP_CONFIG).apiBaseUrl}/api/health`;
  private readonly stateSignal = signal<WakeState>('checking');
  private cycle = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];

  readonly state = this.stateSignal.asReadonly();

  /** Démarre une attente de 3 minutes ; « Réessayer » en relance une. */
  start(): void {
    const cycle = ++this.cycle;
    this.clearTimers();
    this.stateSignal.set('checking');
    this.later(WAKE_TIMINGS.showAfterMs, () => {
      if (cycle === this.cycle && this.stateSignal() === 'checking') this.stateSignal.set('waking');
    });
    this.later(WAKE_TIMINGS.giveUpAfterMs, () => this.finish(cycle, 'unavailable'));
    void this.poll(cycle);
  }

  private async poll(cycle: number): Promise<void> {
    const healthy = await this.probe();
    if (cycle !== this.cycle) return;
    if (healthy) {
      this.finish(cycle, 'ready');
    } else {
      this.later(WAKE_TIMINGS.pollEveryMs, () => void this.poll(cycle));
    }
  }

  /**
   * Une interrogation : la réponse est lue en entier, et son délai maximal annulé dès qu'elle se
   * termine (aucune interrogation ni minuterie ne reste en suspens une fois l'attente finie).
   */
  private async probe(): Promise<boolean> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), WAKE_TIMINGS.requestTimeoutMs);
    try {
      const response = await this.fetchFn(this.url, {
        cache: 'no-store',
        signal: controller.signal,
      });
      await response.text();
      return response.status === 200;
    } catch {
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }

  /** Fin d'une attente : plus aucune interrogation jusqu'au prochain `start()`. */
  private finish(cycle: number, state: 'ready' | 'unavailable'): void {
    if (cycle !== this.cycle) return;
    this.clearTimers();
    this.cycle++;
    this.stateSignal.set(state);
  }

  private later(delayMs: number, action: () => void): void {
    this.timers.push(setTimeout(action, delayMs));
  }

  private clearTimers(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}
