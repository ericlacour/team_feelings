/** Mise en place commune des tests de composants : webservice simulé, session, canal muet. */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { TeamApi } from '../api/team-api';
import { routes } from '../app.routes';
import { TeamSocket } from '../realtime/team-socket';
import { SESSION_KEY, SESSION_STORAGE, Session } from '../session/session-store';
import { FakeApi } from './fake-api';

export class FakeSocket {
  readonly status = signal<'idle' | 'connecting' | 'open' | 'lost' | 'unknown-team'>('idle');
  onChange: () => void = () => undefined;
  connect(_teamId: string, onChange: () => void): void {
    this.onChange = onChange;
    this.status.set('open');
  }
  disconnect(): void {
    this.status.set('idle');
  }
}

export function memoryStorage(initial: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(initial));
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (k) => items.get(k) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (k) => void items.delete(k),
    setItem: (k, v) => void items.set(k, String(v)),
  };
}

export interface Screen {
  readonly api: FakeApi;
  readonly socket: FakeSocket;
  readonly storage: Storage;
  readonly harness: RouterTestingHarness;
  readonly el: HTMLElement;
  /** Laisse les promesses se résoudre puis met l'écran à jour. */
  settle(): Promise<void>;
  q<T extends Element = HTMLElement>(selector: string): T | null;
  text(selector: string): string;
}

/** Ouvre l'application à `url`, avec la session donnée (ou aucune). */
export async function open(
  url: string,
  options: { api?: FakeApi; session?: Partial<Session> | null } = {},
): Promise<Screen> {
  const api = options.api ?? new FakeApi();
  const socket = new FakeSocket();
  const session =
    options.session === null
      ? null
      : { teamId: api.teamId, team: api.name, pseudo: 'Alice', role: 'membre', ...options.session };
  const storage = memoryStorage(session ? { [SESSION_KEY]: JSON.stringify(session) } : {});
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: TeamApi, useValue: api },
      { provide: TeamSocket, useValue: socket },
      { provide: SESSION_STORAGE, useValue: storage },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  const screen: Screen = {
    api,
    socket,
    storage,
    harness,
    get el() {
      return harness.routeNativeElement as HTMLElement;
    },
    async settle() {
      for (let i = 0; i < 5; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        harness.detectChanges();
      }
      await harness.fixture.whenStable();
    },
    q: <T extends Element = HTMLElement>(selector: string) =>
      (harness.routeNativeElement as HTMLElement).querySelector<T>(selector),
    text: (selector: string) =>
      ((harness.routeNativeElement as HTMLElement).querySelector(selector)?.textContent ?? '')
        .replace(/\s+/g, ' ')
        .trim(),
  };
  await screen.settle();
  return screen;
}

/** Saisit une valeur dans un champ, comme au clavier. */
export function type(input: HTMLInputElement | HTMLTextAreaElement | null, value: string): void {
  input!.value = value;
  input!.dispatchEvent(new Event('input'));
}

/** Soumet un formulaire. */
export function submit(form: HTMLFormElement | null): void {
  form!.dispatchEvent(new Event('submit', { cancelable: true }));
}
