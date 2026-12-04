import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import { App } from '../app';
import { ServerWake, WakeState } from './server-wake';
import { WakeScreenComponent } from './wake-screen.component';

const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('WakeScreenComponent (spec disponibilite-service)', () => {
  it('pendant le réveil : message, délai annoncé, rôle « status », pas de bouton', () => {
    const fixture = TestBed.createComponent(WakeScreenComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(text(el.querySelector('#reveil-titre'))).toBe('Réveil du service…');
    expect(text(el.querySelector('.reveil-detail'))).toBe('Ça peut prendre jusqu’à 2 minutes.');
    expect(el.querySelector('[role="status"]')).not.toBeNull();
    expect(el.querySelector('section')?.getAttribute('aria-labelledby')).toBe('reveil-titre');
    expect(el.querySelector('button')).toBeNull();
  });

  it('service indisponible : message et « Réessayer », qui relance l’attente', () => {
    const fixture = TestBed.createComponent(WakeScreenComponent);
    fixture.componentRef.setInput('unavailable', true);
    const retried = vi.fn();
    fixture.componentInstance.retry.subscribe(retried);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(text(el.querySelector('#reveil-titre'))).toBe('Le service ne répond pas.');
    expect(el.querySelector('.reveil-detail')).toBeNull();
    expect(el.querySelector('[role="status"]')).not.toBeNull();
    const button = el.querySelector<HTMLButtonElement>('#reveil-reessayer');
    expect(text(button)).toBe('Réessayer');
    button!.click();
    expect(retried).toHaveBeenCalledOnce();
  });
});

describe('App : écran de réveil à la place des écrans tant que le service ne répond pas', () => {
  function renderApp(initial: WakeState) {
    const state = signal<WakeState>(initial);
    const wake = { state, start: vi.fn() };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ServerWake, useValue: wake }],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return { fixture, state, wake, el: fixture.nativeElement as HTMLElement };
  }

  it('démarre l’attente à l’ouverture et n’affiche rien pendant la première seconde', () => {
    const { el, wake } = renderApp('checking');
    expect(wake.start).toHaveBeenCalledOnce();
    expect(el.querySelector('app-wake-screen')).toBeNull();
    expect(el.querySelector('router-outlet')).toBeNull();
  });

  it('affiche le réveil, puis la page demandée dès que le service répond', () => {
    const { el, state, fixture } = renderApp('waking');
    expect(text(el.querySelector('#reveil-titre'))).toBe('Réveil du service…');
    expect(el.querySelector('router-outlet')).toBeNull();

    state.set('ready');
    fixture.detectChanges();
    expect(el.querySelector('app-wake-screen')).toBeNull();
    expect(el.querySelector('router-outlet')).not.toBeNull();
  });

  it('service indisponible : « Réessayer » relance une attente', () => {
    const { el, wake } = renderApp('unavailable');
    expect(text(el.querySelector('#reveil-titre'))).toBe('Le service ne répond pas.');
    el.querySelector<HTMLButtonElement>('#reveil-reessayer')!.click();
    expect(wake.start).toHaveBeenCalledTimes(2);
  });
});
