// Tests de la couche données : chaque test reprend un scénario des specs du change
// openspec/changes/saisie-ressenti-sprint (connexion, pilotage-sprint, ressenti-sprint).
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, createMemoryStorage, normalize, StoreError, DATA_KEY, SPRINT_LABEL_MAX, COMMENT_MAX } from '../web/store.js';

let storage;
let store;

beforeEach(() => {
  storage = createMemoryStorage();
  store = createStore(storage, { now: () => new Date('2026-12-02T10:00:00Z') });
});

describe('normalize', () => {
  test('ignore les espaces en début/fin et la casse', () => {
    assert.equal(normalize('  LiCorne '), 'licorne');
    assert.equal(normalize(undefined), '');
  });
});

describe('connexion — équipe', () => {
  test('première connexion : équipe créée avec une échelle de 1 à 5', async () => {
    const team = await store.joinTeam('Licorne');
    assert.deepEqual(team, { name: 'Licorne', scale: 5 });
  });

  test('équipe existante avec une casse différente : même équipe, échelle actuelle', async () => {
    await store.joinTeam('Licorne');
    await store.setScale('Licorne', 8);
    const team = await store.joinTeam('  licorne ');
    assert.deepEqual(team, { name: 'Licorne', scale: 8 });
    assert.equal(Object.keys(JSON.parse(storage.getItem(DATA_KEY)).teams).length, 1);
  });

  test("nom d'équipe vide refusé", async () => {
    await assert.rejects(store.joinTeam('   '), { name: 'StoreError', message: /nom d'équipe est obligatoire/ });
  });

  test('les données survivent à une nouvelle instance du store (rechargement)', async () => {
    await store.joinTeam('Licorne');
    await store.openSprint('Licorne', 'Sprint 1');
    const reloaded = createStore(storage);
    const state = await reloaded.getTeamState('Licorne', 'Alice');
    assert.equal(state.sprint.label, 'Sprint 1');
  });
});

describe('pilotage — échelle', () => {
  beforeEach(async () => { await store.joinTeam('Licorne'); });

  test('modification valide de 5 à 10', async () => {
    const team = await store.setScale('Licorne', 10);
    assert.equal(team.scale, 10);
  });

  test('accepte une valeur saisie sous forme de texte', async () => {
    assert.equal((await store.setScale('Licorne', '7')).scale, 7);
  });

  for (const bad of [2, 11, 4.5, 'abc', '', null]) {
    test(`valeur invalide refusée : ${JSON.stringify(bad)}`, async () => {
      await assert.rejects(store.setScale('Licorne', bad), { name: 'StoreError', message: /entre 3 et 10/ });
      assert.equal((await store.joinTeam('Licorne')).scale, 5);
    });
  }

  test('changement d\'échelle après des saisies : « 4 sur 5 » reste « 4 sur 5 »', async () => {
    await store.openSprint('Licorne', 'Sprint 12');
    await store.saveFeeling('Licorne', 'Sprint 12', 'Alice', 4);
    await store.setScale('Licorne', 10);
    const state = await store.getTeamState('Licorne', 'Alice');
    assert.deepEqual({ note: state.sprint.myFeeling.note, scale: state.sprint.myFeeling.scale }, { note: 4, scale: 5 });
    assert.equal(state.scale, 10);
  });
});

describe('pilotage — sprint', () => {
  beforeEach(async () => { await store.joinTeam('Licorne'); });

  test('ouverture : devient le sprint en cours, visible de tous', async () => {
    await store.openSprint('Licorne', 'Sprint 12');
    assert.equal((await store.getTeamState('Licorne', 'Bob')).sprint.label, 'Sprint 12');
  });

  test('libellé vide refusé', async () => {
    await assert.rejects(store.openSprint('Licorne', '  '), { message: /libellé du sprint est obligatoire/ });
  });

  test('libellé déjà utilisé : le sprint redevient en cours avec ses ressentis', async () => {
    await store.openSprint('Licorne', 'Sprint 11');
    await store.saveFeeling('Licorne', 'Sprint 11', 'Alice', 3);
    await store.openSprint('Licorne', 'Sprint 12');
    await store.openSprint('Licorne', 'sprint 11');
    const state = await store.getTeamState('Licorne', 'Alice');
    assert.equal(state.sprint.label, 'Sprint 11');
    assert.equal(state.sprint.myFeeling.note, 3);
  });

  test('libellé de 30 caractères accepté en entier', async () => {
    const label = 'S'.repeat(SPRINT_LABEL_MAX);
    assert.equal((await store.openSprint('Licorne', label)).label, label);
  });

  test('libellé de 31 caractères refusé', async () => {
    await assert.rejects(store.openSprint('Licorne', 'S'.repeat(SPRINT_LABEL_MAX + 1)), { message: /30 caractères/ });
  });

  test('espaces de début et de fin non comptés dans la limite du libellé', async () => {
    assert.equal((await store.openSprint('Licorne', `  ${'S'.repeat(30)}  `)).label.length, 30);
  });

  test('aucun sprint : état sans sprint', async () => {
    assert.equal((await store.getTeamState('Licorne', 'Alice')).sprint, null);
  });
});

describe('pilotage — commentaire global', () => {
  beforeEach(async () => {
    await store.joinTeam('Licorne');
    await store.openSprint('Licorne', 'Sprint 12');
  });

  test('saisi puis visible dans l\'état du sprint', async () => {
    await store.setComment('Licorne', 'Sprint 12', '  Bonne livraison malgré les absences ');
    const state = await store.getTeamState('Licorne', 'Bob');
    assert.equal(state.sprint.comment, 'Bonne livraison malgré les absences');
  });

  test('effacé avec un texte vide', async () => {
    await store.setComment('Licorne', 'Sprint 12', 'Texte');
    await store.setComment('Licorne', 'Sprint 12', '');
    assert.equal((await store.getTeamState('Licorne', 'Bob')).sprint.comment, '');
  });

  test('commentaire de 200 caractères accepté, 201 refusé', async () => {
    assert.equal((await store.setComment('Licorne', 'Sprint 12', 'c'.repeat(COMMENT_MAX))).comment.length, 200);
    await assert.rejects(store.setComment('Licorne', 'Sprint 12', 'c'.repeat(COMMENT_MAX + 1)), { message: /200 caractères/ });
    assert.equal((await store.getTeamState('Licorne', 'Bob')).sprint.comment.length, 200);
  });

  test('espaces de début et de fin non comptés dans la limite du commentaire', async () => {
    assert.equal((await store.setComment('Licorne', 'Sprint 12', ` ${'c'.repeat(200)}   `)).comment.length, 200);
  });

  test('refusé pour un sprint inexistant', async () => {
    await assert.rejects(store.setComment('Licorne', 'Sprint 99', 'x'), StoreError);
  });
});

describe('ressenti', () => {
  beforeEach(async () => {
    await store.joinTeam('Licorne');
  });

  test('saisie impossible sans sprint ouvert', async () => {
    await assert.rejects(store.saveFeeling('Licorne', 'Sprint 12', 'Alice', 3), { message: /Aucun sprint n'est ouvert/ });
  });

  describe('avec un sprint ouvert', () => {
    beforeEach(async () => { await store.openSprint('Licorne', 'Sprint 12'); });

    test('saisie réussie : « 4 sur 5 » enregistré', async () => {
      const feeling = await store.saveFeeling('Licorne', 'Sprint 12', 'Alice', 4);
      assert.deepEqual(feeling, { pseudo: 'Alice', note: 4, scale: 5, updatedAt: '2026-12-02T10:00:00.000Z' });
    });

    test('validation sans note refusée', async () => {
      await assert.rejects(store.saveFeeling('Licorne', 'Sprint 12', 'Alice', undefined), { message: /Choisissez une note/ });
    });

    for (const bad of [0, 6, 2.5, 'x']) {
      test(`note hors échelle refusée : ${JSON.stringify(bad)}`, async () => {
        await assert.rejects(store.saveFeeling('Licorne', 'Sprint 12', 'Alice', bad), { message: /entre 1 et 5/ });
      });
    }

    test('nouvelle saisie du même membre : la note est remplacée', async () => {
      await store.saveFeeling('Licorne', 'Sprint 12', 'Alice', 2);
      await store.saveFeeling('Licorne', 'Sprint 12', 'Alice', 4);
      const state = await store.getTeamState('Licorne', 'Alice');
      assert.equal(state.sprint.myFeeling.note, 4);
      const feelings = JSON.parse(storage.getItem(DATA_KEY)).teams.licorne.sprints['sprint 12'].feelings;
      assert.equal(Object.keys(feelings).length, 1);
    });

    test('même pseudo avec une casse différente : remplace la note', async () => {
      await store.saveFeeling('Licorne', 'Sprint 12', 'Alice', 2);
      await store.saveFeeling('Licorne', 'Sprint 12', ' alice ', 5);
      assert.equal((await store.getTeamState('Licorne', 'ALICE')).sprint.myFeeling.note, 5);
    });

    test('retour d\'un membre ayant déjà noté : sa note actuelle est renvoyée', async () => {
      await store.saveFeeling('Licorne', 'Sprint 12', 'Alice', 4);
      const state = await createStore(storage).getTeamState('Licorne', 'Alice');
      assert.equal(state.sprint.myFeeling.note, 4);
    });

    test('la note de Bob n\'est pas visible par Alice', async () => {
      await store.saveFeeling('Licorne', 'Sprint 12', 'Bob', 1);
      const state = await store.getTeamState('Licorne', 'Alice');
      assert.equal(state.sprint.myFeeling, null);
      assert.ok(!JSON.stringify(state).includes('Bob'));
    });

    test('notes jusqu\'à 7 quand l\'échelle vaut 7', async () => {
      await store.setScale('Licorne', 7);
      assert.equal((await store.saveFeeling('Licorne', 'Sprint 12', 'Alice', 7)).scale, 7);
      await assert.rejects(store.saveFeeling('Licorne', 'Sprint 12', 'Alice', 8), StoreError);
    });
  });
});
