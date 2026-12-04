import { Injectable, InjectionToken, inject, signal } from '@angular/core';

import { APP_CONFIG } from '../config/app-config';

/** `checking` : interrogation en cours ; `up` : `/api/health` a répondu `UP` ; `down` : sinon. */
export type HealthState = 'checking' | 'up' | 'down';

/** Interroge une fois `/api/health` : vrai sur une réponse 200 `{ "status": "UP" }`, faux sinon. */
export type HealthProbe = () => Promise<boolean>;

/** Durée maximale d'une interrogation. */
export const HEALTH_TIMEOUT_MS = 10_000;

export const HEALTH_PROBE = new InjectionToken<HealthProbe>('HEALTH_PROBE', {
  providedIn: 'root',
  factory: () => {
    const url = `${inject(APP_CONFIG).apiBaseUrl}/api/health`;
    return async () => {
      try {
        const response = await fetch(url, {
          cache: 'no-store',
          signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
        });
        if (response.status !== 200) return false;
        const body = (await response.json()) as { status?: unknown };
        return body.status === 'UP';
      } catch {
        return false;
      }
    };
  },
});

/** Disponibilité du webservice, affichée par la page provisoire du socle. */
@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly probe = inject(HEALTH_PROBE);
  private readonly stateSignal = signal<HealthState>('checking');
  private attempt = 0;

  readonly state = this.stateSignal.asReadonly();

  /** Lance une interrogation ; seule la réponse de la dernière compte. */
  async check(): Promise<void> {
    const attempt = ++this.attempt;
    this.stateSignal.set('checking');
    const healthy = await this.probe();
    if (attempt === this.attempt) {
      this.stateSignal.set(healthy ? 'up' : 'down');
    }
  }
}
