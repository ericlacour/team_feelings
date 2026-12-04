import { bootstrapApplication } from '@angular/platform-browser';

import { App } from './app/app';
import { appConfig } from './app/app.config';
import { APP_CONFIG, loadAppConfig } from './app/config/app-config';
import { MESSAGES } from './app/messages.fr';

loadAppConfig()
  .then((config) =>
    bootstrapApplication(App, {
      providers: [...appConfig.providers, { provide: APP_CONFIG, useValue: config }],
    }),
  )
  .catch((err) => {
    console.error(err);
    showUnavailable();
  });

/** Sans config.json, Angular ne démarre pas : on affiche quand même que le webservice est injoignable. */
function showUnavailable(): void {
  const main = document.createElement('main');
  main.className = 'page';
  const status = document.createElement('p');
  status.className = 'carte etat-service';
  status.setAttribute('role', 'alert');
  status.textContent = MESSAGES.errors.unreachable;
  main.append(status);
  document.querySelector('app-root')?.replaceChildren(main);
}
