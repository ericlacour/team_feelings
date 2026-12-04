import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';

import { MESSAGES } from '../messages.fr';
import { ANONYMITY_MIN, COMMENT_MAX, SCALE_MAX, SCALE_MIN, SPRINT_LABEL_MAX } from './display';
import { TeamView } from './team-view';

/** Fenêtre de confirmation de la clôture (remplacée dans les tests). */
export const confirmClose = (text: string): boolean => window.confirm(text);

/**
 * Pilotage (spec pilotage-sprint), réservé à l'animateur : échelle, ouverture d'un sprint,
 * clôture avec confirmation, commentaire avec compteur. Un seul message pour le bloc.
 */
@Component({
  selector: 'app-pilotage-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="bloc-pilotage" class="bandeau" aria-labelledby="titre-pilotage">
      <h2 id="titre-pilotage" class="bandeau-titre">{{ m.title }}</h2>
      <p
        id="pilotage-message"
        class="message message-pilotage"
        [class.succes]="view.pilotageMessage().kind === 'succes'"
        [class.erreur]="view.pilotageMessage().kind === 'erreur'"
        role="status"
      >
        {{ view.pilotageMessage().text }}
      </p>

      <form
        id="form-echelle"
        class="reglage reglage-en-ligne"
        novalidate
        (submit)="saveScale($event)"
      >
        <label for="echelle-valeur">{{ m.scaleLabel }}</label>
        <input
          #scale
          id="echelle-valeur"
          name="echelle"
          type="number"
          step="1"
          class="saisie saisie-courte"
          [min]="scaleMin"
          [max]="scaleMax"
          [value]="view.state()?.scale"
        />
        <button type="submit" class="bouton bouton-principal">{{ m.save }}</button>
      </form>

      <form id="form-sprint" class="reglage" novalidate (submit)="open($event)">
        <div class="ligne ligne-sprint-tete">
          <label for="sprint-libelle">{{ m.openLabel }}</label>
          <button
            type="button"
            id="bouton-cloture"
            class="bouton bouton-cloture"
            [disabled]="!sprint() || sprint()!.closed"
            (click)="close()"
          >
            {{ m.close }}
          </button>
        </div>
        <div class="ligne">
          <input
            #label
            id="sprint-libelle"
            name="libelle"
            class="saisie"
            [attr.maxlength]="labelMax"
            [placeholder]="m.openPlaceholder"
          />
          <button type="submit" class="bouton bouton-principal">{{ m.open }}</button>
        </div>
      </form>

      <form id="form-commentaire" class="reglage" novalidate (submit)="saveComment($event)">
        <label for="commentaire-texte">{{ m.commentLabel }}</label>
        <textarea
          id="commentaire-texte"
          name="commentaire"
          rows="4"
          class="saisie saisie-zone"
          aria-describedby="commentaire-compteur"
          [attr.maxlength]="commentMax"
          [disabled]="!sprint()"
          [placeholder]="sprint() ? m.commentPlaceholder : m.commentPlaceholderNoSprint"
          [value]="comment()"
          (input)="comment.set($any($event.target).value)"
        ></textarea>
        <div class="ligne ligne-commentaire">
          <p id="commentaire-compteur" class="compteur" aria-live="polite">
            {{ m.remaining(commentMax - comment().length) }}
          </p>
          <button
            type="submit"
            id="commentaire-bouton"
            class="bouton bouton-principal"
            [disabled]="!sprint()"
          >
            {{ m.save }}
          </button>
        </div>
      </form>
    </section>
  `,
})
export class PilotageCard {
  protected readonly view = inject(TeamView);
  protected readonly m = MESSAGES.pilotage;
  protected readonly scaleMin = SCALE_MIN;
  protected readonly scaleMax = SCALE_MAX;
  protected readonly labelMax = SPRINT_LABEL_MAX;
  protected readonly commentMax = COMMENT_MAX;
  private readonly scaleInput = viewChild.required<ElementRef<HTMLInputElement>>('scale');
  private readonly labelInput = viewChild.required<ElementRef<HTMLInputElement>>('label');

  protected readonly sprint = computed(() => this.view.state()?.sprint ?? null);
  /** Brouillon du commentaire, repris du serveur quand le sprint ou son commentaire change. */
  protected readonly comment = linkedSignal(() => this.sprint()?.comment ?? '');

  private get teamId(): string {
    return this.view.current.teamId;
  }

  async saveScale(event: Event): Promise<void> {
    event.preventDefault();
    const raw = this.scaleInput().nativeElement.value.trim();
    const scale = raw === '' ? null : Number(raw);
    await this.view.run(this.view.pilotageMessage, async () => {
      const team = await this.view.api.setScale(this.teamId, scale);
      await this.view.refresh();
      return this.m.scaleSaved(team.scale);
    });
  }

  async open(event: Event): Promise<void> {
    event.preventDefault();
    await this.view.run(this.view.pilotageMessage, async () => {
      const sprint = await this.view.api.openSprint(
        this.teamId,
        this.labelInput().nativeElement.value,
      );
      this.view.selectedSprintId.set(null);
      this.labelInput().nativeElement.value = '';
      this.view.feelingMessage.set({ text: '', kind: '' });
      await this.view.refresh();
      return sprint.closed
        ? this.m.openedClosing(sprint.closed, sprint.label)
        : this.m.opened(sprint.label);
    });
  }

  async close(): Promise<void> {
    const sprint = this.sprint();
    if (!sprint || sprint.closed) return;
    await this.view.run(this.view.pilotageMessage, async () => {
      const { votes } = await this.view.api.getSprintResults(this.teamId, sprint.sprintId);
      if (!confirmClose(this.m.confirmClose(sprint.label, votes, ANONYMITY_MIN))) return null;
      const closed = await this.view.api.closeSprint(this.teamId);
      this.view.selectedSprintId.set(null);
      this.view.feelingMessage.set({ text: '', kind: '' });
      await this.view.refresh();
      return this.m.closedDone(closed.label);
    });
  }

  async saveComment(event: Event): Promise<void> {
    event.preventDefault();
    const sprint = this.sprint();
    if (!sprint) return;
    await this.view.run(this.view.pilotageMessage, async () => {
      const result = await this.view.api.setComment(this.teamId, sprint.sprintId, this.comment());
      await this.view.refresh();
      return result.comment ? this.m.commentSaved : this.m.commentCleared;
    });
  }
}
