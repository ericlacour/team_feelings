import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject } from '@angular/core';

import { MESSAGES } from '../messages.fr';
import { FeelingCard } from './feeling-card.component';
import { PilotageCard } from './pilotage-card.component';
import { ResultsCard } from './results-card.component';
import { TeamView } from './team-view';

/** Écran équipe : sprint en cours et ressenti ; Résultats et Pilotage pour l'animateur. */
@Component({
  selector: 'app-team',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [TeamView],
  imports: [FeelingCard, PilotageCard, ResultsCard],
  template: `
    @if (view.session(); as session) {
      <section id="vue-equipe" class="vue">
        <header class="barre">
          <div>
            <h1 class="barre-equipe" id="equipe-nom">
              {{ m.team(view.state()?.name ?? session.team) }}
            </h1>
            <p class="barre-utilisateur">
              <span id="equipe-pseudo">{{ session.pseudo }}</span> ·
              <span id="equipe-role" class="puce-role">{{
                view.isAnimator ? m.animator : m.member
              }}</span>
            </p>
          </div>
          <button
            type="button"
            id="bouton-deconnexion"
            class="bouton bouton-secondaire"
            (click)="view.logout()"
          >
            {{ m.logout }}
          </button>
        </header>
        <p id="connexion-perdue" class="message connexion-perdue" role="status">
          @if (view.socketStatus() === 'lost') {
            {{ m.connectionLost }}
          }
        </p>

        @if (view.state()) {
          <div class="grille-equipe">
            <app-feeling-card />
            @if (view.isAnimator) {
              <app-results-card />
              <app-pilotage-card />
            }
          </div>
        }
      </section>
    }
  `,
})
export class TeamComponent implements OnInit, OnDestroy {
  protected readonly view = inject(TeamView);
  protected readonly m = MESSAGES.bar;

  ngOnInit(): void {
    void this.view.start();
  }

  ngOnDestroy(): void {
    this.view.stop();
  }
}
