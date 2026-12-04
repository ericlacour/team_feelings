import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';

import { TeamApi, errorMessage } from '../api/team-api';
import { MESSAGES } from '../messages.fr';
import { SessionStore } from '../session/session-store';
import { NAME_MAX } from '../team/display';

/** Écran de connexion (spec connexion) : pseudo, équipe et rôle déclaratif. */
@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="vue-connexion" class="vue">
      <header class="entete">
        <h1 class="titre">
          {{ m.title }} <span class="accent">{{ m.titleAccent }}</span>
        </h1>
        <p class="sous-titre">{{ m.subtitle }}</p>
      </header>

      <form id="form-connexion" class="carte" novalidate (submit)="submit($event)">
        <div class="champ">
          <label for="connexion-pseudo">{{ m.pseudo }}</label>
          <input
            #pseudo
            id="connexion-pseudo"
            name="pseudo"
            class="saisie"
            autocomplete="nickname"
            [attr.maxlength]="max"
            [placeholder]="m.pseudoPlaceholder"
          />
        </div>
        <div class="champ">
          <label for="connexion-equipe">{{ m.team }}</label>
          <input
            #team
            id="connexion-equipe"
            name="equipe"
            class="saisie"
            autocomplete="organization"
            [attr.maxlength]="max"
            [placeholder]="m.teamPlaceholder"
          />
        </div>
        <label class="case">
          <input #animator id="connexion-animateur" name="animateur" type="checkbox" />
          {{ m.animator }}
        </label>
        <p id="connexion-message" class="message" [class.erreur]="error()" role="alert">
          {{ error() }}
        </p>
        <button type="submit" class="bouton bouton-principal" [disabled]="busy()">
          {{ m.submit }}
        </button>
      </form>

      <p class="note-locale">{{ m.shared }}</p>
    </section>
  `,
})
export class LoginComponent {
  protected readonly m = MESSAGES.login;
  protected readonly max = NAME_MAX;
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  private readonly pseudo = viewChild.required<ElementRef<HTMLInputElement>>('pseudo');
  private readonly team = viewChild.required<ElementRef<HTMLInputElement>>('team');
  private readonly animator = viewChild.required<ElementRef<HTMLInputElement>>('animator');
  private readonly api = inject(TeamApi);
  private readonly sessions = inject(SessionStore);
  private readonly router = inject(Router);

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    const pseudo = this.pseudo().nativeElement.value.trim();
    const teamName = this.team().nativeElement.value.trim();
    if (!pseudo) {
      this.error.set(this.m.pseudoRequired);
      this.pseudo().nativeElement.focus();
      return;
    }
    if (!teamName) {
      this.error.set(this.m.teamRequired);
      this.team().nativeElement.focus();
      return;
    }
    this.busy.set(true);
    try {
      const team = await this.api.joinTeam(teamName);
      this.sessions.save({
        teamId: team.teamId,
        team: team.name,
        pseudo,
        role: this.animator().nativeElement.checked ? 'animateur' : 'membre',
      });
      this.error.set('');
      await this.router.navigate(['/equipe']);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
