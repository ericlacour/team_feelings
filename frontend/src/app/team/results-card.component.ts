import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { MESSAGES } from '../messages.fr';
import {
  ANONYMITY_MIN,
  formatAverage,
  moodColor,
  moodFace,
  moodTextColor,
  moodWord,
  position,
  resultsState,
  tokenColumns,
  trend,
  votersText,
} from './display';
import { GaugeComponent } from './gauge.component';
import { TeamView } from './team-view';

/**
 * Résultats (spec resultats-sprint), réservés à l'animateur : choix du sprint, et selon l'état
 * aucun vote, sprint ouvert, sprint clos sous le seuil, ou jauge, humeur, tendance, jetons et
 * votants. Jamais de note associée à un pseudo.
 */
@Component({
  selector: 'app-results-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GaugeComponent],
  template: `
    <section id="bloc-resultats" class="carte resultats" aria-labelledby="titre-resultats">
      <div class="resultats-tete">
        <h2 id="titre-resultats" class="surtitre">{{ m.title }}</h2>
        <label for="resultats-sprint" class="visuellement-cache">{{ m.sprintSelect }}</label>
        <select
          id="resultats-sprint"
          class="saisie saisie-select"
          [hidden]="!view.sprints().length"
          (change)="select($any($event.target).value)"
        >
          @for (sprint of view.sprints(); track sprint.sprintId) {
            <option [value]="sprint.sprintId" [selected]="sprint.sprintId === shownId()">
              {{ m.option(sprint.label, sprint.current, sprint.closed) }}
            </option>
          }
        </select>
      </div>

      @if (!view.sprints().length) {
        <p id="resultats-vide" class="resultats-vide">{{ m.noSprint }}</p>
      } @else if (results(); as r) {
        @switch (state()) {
          @case ('vide') {
            <p id="resultats-vide" class="resultats-vide">{{ m.noVote }}</p>
          }
          @case ('resultats') {
            <div id="resultats-contenu" class="resultats-corps">
              <div class="resultats-jauge">
                <div class="jauge">
                  <svg id="resultats-arc" appGauge [scale]="r.scale" [average]="r.average!"></svg>
                  <p class="jauge-centre">
                    <span class="resultats-moyenne"
                      ><span id="resultats-moyenne">{{ average() }}</span
                      >&#32;
                      <span id="resultats-sur" class="resultats-sur">{{
                        m.on(r.scale)
                      }}</span></span
                    >
                    <span id="resultats-votes" class="resultats-votes">{{ m.votes(r.votes) }}</span>
                  </p>
                </div>
                <p class="resultats-humeur-ligne">
                  <span
                    id="resultats-humeur"
                    class="humeur"
                    [style.background]="mood().background"
                    [style.color]="mood().color"
                    ><svg class="humeur-visage" viewBox="0 0 100 100" aria-hidden="true">
                      <circle cx="50" cy="50" r="48" [attr.fill]="mood().face.color" />
                      <ellipse
                        cx="35"
                        cy="40"
                        rx="5.5"
                        [attr.ry]="mood().face.eyeHeight"
                        fill="#ffffff"
                      />
                      <ellipse
                        cx="65"
                        cy="40"
                        rx="5.5"
                        [attr.ry]="mood().face.eyeHeight"
                        fill="#ffffff"
                      />
                      <path
                        [attr.d]="mood().face.mouth"
                        fill="none"
                        stroke="#ffffff"
                        stroke-width="6"
                        stroke-linecap="round"
                      /></svg
                    >{{ mood().word }}</span
                  >
                  @if (trend(); as t) {
                    <span
                      id="resultats-tendance"
                      [class]="'tendance tendance-' + t.direction"
                      [title]="t.title"
                      [attr.aria-label]="t.label"
                      >{{ t.text }}</span
                    >
                  }
                </p>
                @if (r.convertedCount) {
                  <p id="resultats-conversion" class="resultats-conversion">
                    {{ m.converted(r.convertedCount) }}
                  </p>
                }
              </div>
              <div class="resultats-repartition">
                <ol id="resultats-jetons" class="jetons" [attr.aria-label]="m.distribution">
                  @for (column of tokens(); track column.note) {
                    <li>
                      <span class="visuellement-cache">{{ column.label }}</span>
                      <span class="jetons-pile" aria-hidden="true">
                        @for (token of column.tokens; track $index) {
                          <span
                            class="jeton"
                            [style.background]="token.color"
                            [style.animation-delay]="token.delay"
                          ></span>
                        } @empty {
                          <span class="jeton-vide"></span>
                        }
                        @if (column.more) {
                          <span class="jeton-plus">{{ column.more }}</span>
                        }
                      </span>
                      <span class="jetons-note" aria-hidden="true">{{ column.note }}</span>
                    </li>
                  }
                </ol>
                <p id="resultats-votants" class="resultats-votants" [title]="voters().title">
                  {{ voters().text }}
                </p>
              </div>
            </div>
          }
          @default {
            <div id="resultats-attente" class="resultats-attente">
              <p id="resultats-attente-message" class="resultats-attente-message">
                {{ waiting() }}
              </p>
              <p id="resultats-attente-votants" class="resultats-votants" [title]="voters().title">
                {{ voters().text }}
              </p>
              @if (r.convertedCount) {
                <p id="resultats-attente-conversion" class="resultats-conversion">
                  {{ m.converted(r.convertedCount) }}
                </p>
              }
            </div>
          }
        }
      }
    </section>
  `,
})
export class ResultsCard {
  protected readonly view = inject(TeamView);
  protected readonly m = MESSAGES.results;

  protected readonly results = this.view.results;
  protected readonly shownId = computed(() => this.results()?.sprintId ?? null);
  protected readonly state = computed(() => {
    const r = this.results();
    return r ? resultsState(r) : 'vide';
  });
  protected readonly average = computed(() => formatAverage(this.results()?.average ?? 0));
  protected readonly mood = computed(() => {
    const r = this.results()!;
    const t = position(r.average ?? 1, r.scale);
    return {
      word: moodWord(t),
      background: moodColor(t, 0.14),
      color: moodTextColor(t),
      face: moodFace(t),
    };
  });
  protected readonly trend = computed(() => {
    const r = this.results();
    return r ? trend(r) : null;
  });
  protected readonly tokens = computed(() => tokenColumns(this.results()?.distribution ?? []));
  protected readonly voters = computed(() => votersText(this.results()?.voters ?? []));
  protected readonly waiting = computed(() => {
    const r = this.results()!;
    return this.state() === 'en-cours'
      ? this.m.waitingOpen(r.votes, ANONYMITY_MIN)
      : this.m.waitingMasked(r.votes, ANONYMITY_MIN);
  });

  protected select(value: string): void {
    void this.view.selectSprint(Number(value));
  }
}
