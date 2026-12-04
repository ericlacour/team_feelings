import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { ServerWake } from './wake/server-wake';
import { WakeScreenComponent } from './wake/wake-screen.component';

/**
 * Racine : l'écran de connexion ou l'écran équipe, selon la route, une fois le webservice réveillé
 * (spec `disponibilite-service`). Pendant l'attente, la route et la session sont conservées.
 */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, WakeScreenComponent],
  template: `
    <main class="page">
      @switch (wake.state()) {
        @case ('ready') {
          <router-outlet />
        }
        @case ('waking') {
          <app-wake-screen />
        }
        @case ('unavailable') {
          <app-wake-screen [unavailable]="true" (retry)="wake.start()" />
        }
      }
    </main>
  `,
})
export class App {
  protected readonly wake = inject(ServerWake);

  constructor() {
    this.wake.start();
  }
}
