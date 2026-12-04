import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { SESSION_KEY, SESSION_STORAGE, SessionStore, safeLocalStorage } from './session-store';

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(initial));
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
}

function store(storage: Storage | null) {
  TestBed.configureTestingModule({ providers: [{ provide: SESSION_STORAGE, useValue: storage }] });
  return TestBed.inject(SessionStore);
}

const ALICE = {
  teamId: 'Qm7tY2wR9pLk4XcV8bNz3D',
  team: 'Licorne',
  pseudo: 'Alice',
  role: 'membre',
};

describe('SessionStore', () => {
  it('relit la session enregistrée au démarrage (Rechargement de la page)', () => {
    const storage = memoryStorage({ [SESSION_KEY]: JSON.stringify(ALICE) });
    expect(store(storage).session()).toEqual(ALICE);
  });

  it('enregistre puis efface la session', () => {
    const storage = memoryStorage();
    const sessions = store(storage);
    sessions.save({ ...ALICE, role: 'animateur' });
    expect(JSON.parse(storage.getItem(SESSION_KEY)!)).toMatchObject({ role: 'animateur' });
    sessions.clear();
    expect(storage.getItem(SESSION_KEY)).toBeNull();
    expect(sessions.session()).toBeNull();
  });

  it.each([
    ['illisible', '{'],
    ['sans équipe', JSON.stringify({ ...ALICE, teamId: undefined })],
    ['pseudo vide', JSON.stringify({ ...ALICE, pseudo: '' })],
    ['rôle inconnu', JSON.stringify({ ...ALICE, role: 'chef' })],
    ['ancien format du prototype', JSON.stringify({ pseudo: 'Alice', team: 'Licorne' })],
  ])('ignore une session %s', (_case, raw) => {
    expect(store(memoryStorage({ [SESSION_KEY]: raw })).session()).toBeNull();
  });

  it('fonctionne sans stockage (navigation privée stricte)', () => {
    const sessions = store(null);
    sessions.save(ALICE as never);
    expect(sessions.session()).toEqual(ALICE);
  });

  it('détecte un localStorage disponible', () => {
    expect(safeLocalStorage()).toBe(window.localStorage);
  });
});
