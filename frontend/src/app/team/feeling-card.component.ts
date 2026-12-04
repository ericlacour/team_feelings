import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';

import { MESSAGES } from '../messages.fr';
import { TeamView } from './team-view';

/**
 * Sprint en cours et ressenti (spec ressenti-sprint), pour tous les rôles : notes de 1 à X, note
 * actuelle, commentaire de l'animateur en lecture seule, sprint clos en lecture seule.
 */
@Component({
  selector: 'app-feeling-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="bloc-ressenti" class="carte" aria-labelledby="titre-ressenti">
      <p id="surtitre-ressenti" class="surtitre">{{ closed() ? m.closed : m.current }}</p>
      <h2 id="titre-ressenti" class="titre-sprint">{{ sprint()?.label ?? m.none }}</h2>

      @if (!sprint()) {
        <p id="aucun-sprint" class="message">
          {{ view.isAnimator ? m.noSprintAnimator : m.noSprintMember }}
        </p>
      }

      @if (!view.isAnimator && sprint()?.comment) {
        <blockquote id="commentaire-lecture" class="commentaire">
          <p class="commentaire-libelle">{{ m.commentLabel }}</p>
          <p id="commentaire-lecture-texte">{{ sprint()?.comment }}</p>
        </blockquote>
      }

      @if (closed()) {
        <p id="sprint-clos" class="message sprint-clos" role="status">{{ closedText() }}</p>
      }

      @if (sprint() && !closed()) {
        <form id="form-ressenti" novalidate (submit)="submit($event)">
          <fieldset class="selecteur-groupe">
            <legend>{{ m.legend }}</legend>
            <div id="ressenti-notes" class="selecteur">
              @for (note of notes(); track note) {
                <input
                  type="radio"
                  name="note"
                  [id]="'note-' + note"
                  [value]="note"
                  [checked]="selected() === note"
                  (change)="selected.set(note)"
                />
                <label [for]="'note-' + note" [attr.aria-label]="m.noteLabel(note, scale())">{{
                  note
                }}</label>
              }
            </div>
          </fieldset>
          <div class="ligne ligne-validation">
            <button type="submit" class="bouton bouton-principal">{{ m.submit }}</button>
            @if (mine() && !view.feelingMessage().text) {
              <p id="ressenti-actuel" class="ressenti-actuel">
                {{ m.currentNote(mine()!.note, mine()!.scale) }}
              </p>
            }
            <p
              id="ressenti-message"
              class="message"
              [class.succes]="view.feelingMessage().kind === 'succes'"
              [class.erreur]="view.feelingMessage().kind === 'erreur'"
              role="status"
            >
              {{ view.feelingMessage().text }}
            </p>
          </div>
        </form>
      }
    </section>
  `,
})
export class FeelingCard {
  protected readonly view = inject(TeamView);
  protected readonly m = MESSAGES.feeling;

  protected readonly sprint = computed(() => this.view.state()?.sprint ?? null);
  protected readonly scale = computed(() => this.view.state()?.scale ?? 5);
  protected readonly closed = computed(() => this.sprint()?.closed === true);
  protected readonly mine = computed(() => this.sprint()?.myFeeling ?? null);
  protected readonly notes = computed(() => Array.from({ length: this.scale() }, (_, i) => i + 1));

  /** Note choisie : la note actuelle si elle est sur l'échelle en vigueur, relue à chaque mise à jour. */
  protected readonly selected = linkedSignal<number | null>(() => {
    const mine = this.mine();
    return mine && mine.scale === this.scale() ? mine.note : null;
  });

  protected readonly closedText = computed(() => {
    const mine = this.mine();
    return [
      this.m.closedFrozen,
      mine ? this.m.closedMine(mine.note, mine.scale) : '',
      this.view.isAnimator ? this.m.closedNextAnimator : this.m.closedNextMember,
    ]
      .filter(Boolean)
      .join(' ');
  });

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    const sprint = this.sprint();
    if (!sprint) return;
    const session = this.view.current;
    await this.view.run(this.view.feelingMessage, async () => {
      const feeling = await this.view.api.saveFeeling(
        session.teamId,
        sprint.sprintId,
        session.pseudo,
        this.selected(),
      );
      await this.view.refresh();
      return this.m.saved(feeling.note, feeling.scale);
    });
  }
}
