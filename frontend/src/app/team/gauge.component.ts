import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';

import { GAUGE, gaugePoint, gaugeSegments, moodColor, position } from './display';

/** Durée de l'animation de la jauge. */
export const GAUGE_ANIMATION_MS = 700;

/**
 * Jauge en demi-cercle graduée de 1 à X, remplie jusqu'à la moyenne (spec resultats-sprint,
 * « Moyenne présentée en jauge »). Animée depuis la valeur précédente, sauf mouvement réduit.
 */
@Component({
  // Sélecteur d'attribut sur <svg> : la jauge reste l'élément SVG de la mise en page du prototype.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'svg[appGauge]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jauge-arc', viewBox: '0 0 172 96', 'aria-hidden': 'true' },
  template: `
    @for (segment of segments(); track $index) {
      <svg:path
        [attr.d]="segment.track"
        [attr.stroke]="segment.trackColor"
        [attr.stroke-width]="width"
        fill="none"
      />
      @if (segment.fill) {
        <svg:path
          class="jauge-plein"
          [attr.d]="segment.fill"
          [attr.stroke]="segment.fillColor"
          [attr.stroke-width]="width"
          fill="none"
        />
      }
    }
    <svg:circle
      class="jauge-curseur"
      r="8"
      fill="#ffffff"
      stroke-width="4"
      [attr.cx]="cursor()[0].toFixed(2)"
      [attr.cy]="cursor()[1].toFixed(2)"
      [attr.stroke]="cursorColor()"
    />
    <svg:text class="jauge-borne" text-anchor="middle" [attr.x]="left" [attr.y]="bottom">
      1
    </svg:text>
    <svg:text class="jauge-borne" text-anchor="middle" [attr.x]="right" [attr.y]="bottom">
      {{ scale() }}
    </svg:text>
  `,
})
export class GaugeComponent {
  readonly scale = input.required<number>();
  readonly average = input.required<number>();

  protected readonly width = GAUGE.width;
  protected readonly left = gaugePoint(0)[0];
  protected readonly right = gaugePoint(1)[0];
  protected readonly bottom = GAUGE.cy + 8;

  /** Valeur dessinée, qui rejoint `average` pendant l'animation. */
  protected readonly drawn = signal(1);
  protected readonly segments = computed(() => gaugeSegments(this.scale(), this.drawn()));
  protected readonly cursor = computed(() => gaugePoint(position(this.drawn(), this.scale())));
  protected readonly cursorColor = computed(() => moodColor(position(this.drawn(), this.scale())));

  private frame = 0;
  private lastScale: number | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
    effect(() => {
      const scale = this.scale();
      const target = this.average();
      untracked(() => this.animate(scale, target));
    });
  }

  private animate(scale: number, target: number): void {
    const from = this.lastScale === scale ? this.drawn() : 1;
    this.lastScale = scale;
    cancelAnimationFrame(this.frame);
    if (from === target || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      this.drawn.set(target);
      return;
    }
    const start = performance.now();
    this.drawn.set(from);
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / GAUGE_ANIMATION_MS);
      this.drawn.set(from + (target - from) * (1 - (1 - progress) ** 3));
      if (progress < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }
}
