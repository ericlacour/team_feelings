import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';

import { HealthService } from './health/health.service';
import { MESSAGES } from './messages.fr';

/** Page provisoire du socle, remplacée par l'écran de connexion lors de la parité. */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page">
      <header class="entete">
        <h1 class="titre">
          {{ messages.title }} <span class="accent">{{ messages.titleAccent }}</span>
        </h1>
        <p class="sous-titre">{{ messages.subtitle }}</p>
      </header>
      <section class="carte etat-service" aria-live="polite">
        @switch (health.state()) {
          @case ('checking') {
            <p>{{ messages.health.checking }}</p>
          }
          @case ('up') {
            <p class="disponible">{{ messages.health.up }}</p>
          }
          @case ('down') {
            <p class="injoignable">{{ messages.health.down }}</p>
            <button type="button" class="bouton bouton-secondaire" (click)="health.check()">
              {{ messages.health.retry }}
            </button>
          }
        }
      </section>
    </main>
  `,
})
export class App implements OnInit {
  protected readonly health = inject(HealthService);
  protected readonly messages = MESSAGES;

  ngOnInit(): void {
    void this.health.check();
  }
}
