import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';

import { App } from './app';
import { HealthService, HealthState } from './health/health.service';

describe('App', () => {
  function render(state: HealthState) {
    const health = { state: signal(state), check: vi.fn(async () => undefined) };
    TestBed.configureTestingModule({ providers: [{ provide: HealthService, useValue: health }] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return { health, element: fixture.nativeElement as HTMLElement };
  }

  it('checks the webservice at startup', () => {
    const { health, element } = render('checking');
    expect(health.check).toHaveBeenCalledOnce();
    expect(element.textContent).toContain('Vérification du webservice…');
  });

  it('shows « Webservice disponible » when it answers', () => {
    const { element } = render('up');
    expect(element.querySelector('.disponible')?.textContent).toBe('Webservice disponible');
    expect(element.querySelector('button')).toBeNull();
  });

  it('shows « Webservice injoignable » and retries on demand', () => {
    const { health, element } = render('down');
    expect(element.querySelector('.injoignable')?.textContent).toBe('Webservice injoignable');
    element.querySelector<HTMLButtonElement>('button')!.click();
    expect(health.check).toHaveBeenCalledTimes(2);
  });
});
