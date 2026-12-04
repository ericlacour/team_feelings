import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { APP_CONFIG } from '../config/app-config';
import { HEALTH_PROBE, HealthService } from './health.service';

describe('HealthService', () => {
  function service(probe: () => Promise<boolean>): HealthService {
    TestBed.configureTestingModule({ providers: [{ provide: HEALTH_PROBE, useValue: probe }] });
    return TestBed.inject(HealthService);
  }

  it('passes to up when the webservice answers', async () => {
    const health = service(async () => true);
    expect(health.state()).toBe('checking');
    await health.check();
    expect(health.state()).toBe('up');
  });

  it('passes to down when the webservice does not answer', async () => {
    const health = service(async () => false);
    await health.check();
    expect(health.state()).toBe('down');
  });

  it('keeps only the answer of the latest check', async () => {
    let release: (healthy: boolean) => void = () => undefined;
    const answers = [
      new Promise<boolean>((resolve) => (release = resolve)),
      Promise.resolve(false),
    ];
    const health = service(() => answers.shift()!);
    const first = health.check();
    await health.check();
    release(true);
    await first;
    expect(health.state()).toBe('down');
  });
});

describe('HEALTH_PROBE', () => {
  afterEach(() => vi.unstubAllGlobals());

  function probe(response: Promise<Response>) {
    const fetchMock = vi.fn(() => response);
    vi.stubGlobal('fetch', fetchMock);
    TestBed.configureTestingModule({
      providers: [{ provide: APP_CONFIG, useValue: { apiBaseUrl: 'https://api.example' } }],
    });
    return { run: TestBed.inject(HEALTH_PROBE), fetchMock };
  }

  it('calls /api/health on the configured webservice and accepts UP', async () => {
    const { run, fetchMock } = probe(Promise.resolve(Response.json({ status: 'UP' })));
    await expect(run()).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith('https://api.example/api/health', expect.anything());
  });

  it('refuses another status, an error status or a network error', async () => {
    await expect(probe(Promise.resolve(Response.json({ status: 'DOWN' }))).run()).resolves.toBe(
      false,
    );
    TestBed.resetTestingModule();
    await expect(probe(Promise.resolve(new Response('', { status: 503 }))).run()).resolves.toBe(
      false,
    );
    TestBed.resetTestingModule();
    await expect(probe(Promise.reject(new TypeError('offline'))).run()).resolves.toBe(false);
  });
});
