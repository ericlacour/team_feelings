import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { MESSAGES } from '../messages.fr';

/**
 * Écran affiché pendant le réveil du webservice, ou quand il ne répond pas au bout de 3 minutes
 * (spec `disponibilite-service`).
 */
@Component({
  selector: 'app-wake-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="vue-reveil" class="vue" aria-labelledby="reveil-titre">
      <div class="carte reveil" role="status">
        @if (unavailable()) {
          <h1 id="reveil-titre" class="reveil-titre">{{ m.unavailable }}</h1>
          <button
            type="button"
            id="reveil-reessayer"
            class="bouton bouton-principal"
            (click)="retry.emit()"
          >
            {{ m.retry }}
          </button>
        } @else {
          <span class="reveil-indicateur" aria-hidden="true"></span>
          <h1 id="reveil-titre" class="reveil-titre">{{ m.waking }}</h1>
          <p class="reveil-detail">{{ m.wakingLead }}</p>
        }
      </div>
    </section>
  `,
})
export class WakeScreenComponent {
  readonly unavailable = input(false);
  readonly retry = output<void>();
  protected readonly m = MESSAGES.wake;
}
