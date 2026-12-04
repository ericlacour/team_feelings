import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';

import { LoginComponent } from './login/login.component';
import { SessionStore } from './session/session-store';
import { TeamComponent } from './team/team.component';

/** `/equipe` sans session : retour à `/connexion`. */
export const sessionGuard: CanActivateFn = () =>
  inject(SessionStore).session() ? true : inject(Router).parseUrl('/connexion');

/** `/connexion` avec une session : directement à `/equipe` (rechargement de la page). */
export const loginGuard: CanActivateFn = () =>
  inject(SessionStore).session() ? inject(Router).parseUrl('/equipe') : true;

export const routes: Routes = [
  { path: 'connexion', component: LoginComponent, canActivate: [loginGuard] },
  { path: 'equipe', component: TeamComponent, canActivate: [sessionGuard] },
  { path: '**', redirectTo: 'equipe' },
];
