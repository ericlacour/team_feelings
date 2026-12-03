// Tests de la couche données : chaque test reprend un scénario des specs du change
// openspec/changes/saisie-ressenti-sprint (connexion, pilotage-sprint, ressenti-sprint).
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, createMemoryStorage, normalize, StoreError, DATA_KEY, SPRINT_LABEL_MAX, COMMENT_MAX, convertNote, ANONYMITY_MIN } from '../web/store.js';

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

describe('résultats — liste des sprints', () => {
  let clock;
  beforeEach(async () => {
    clock = 0;
    store = createStore(storage, { now: () => new Date(Date.UTC(2026, 11, 1) + (clock += 60000)) });
    await store.joinTeam('Licorne');
  });

  test('du plus récent au plus ancien, avec le sprint en cours signalé', async () => {
    await store.openSprint('Licorne', 'Sprint 1');
    await store.openSprint('Licorne', 'Sprint 2');
    assert.deepEqual(await store.listSprints('Licorne'), [
      { label: 'Sprint 2', current: true },
      { label: 'Sprint 1', current: false },
    ]);
  });

  test('un sprint rouvert remonte en tête', async () => {
    await store.openSprint('Licorne', 'Sprint 1');
    await store.openSprint('Licorne', 'Sprint 2');
    await store.openSprint('Licorne', 'sprint 1');
    assert.deepEqual((await store.listSprints('Licorne')).map((s) => s.label), ['Sprint 1', 'Sprint 2']);
  });

  test('sprints sans date (données anciennes) placés à la fin, plus récent inséré d\'abord', async () => {
    const data = { teams: { licorne: { name: 'Licorne', scale: 5, currentSprint: 'b', sprints: {
      a: { label: 'A', comment: '', feelings: {} },
      b: { label: 'B', comment: '', feelings: {} },
    } } } };
    storage.setItem(DATA_KEY, JSON.stringify(data));
    await store.openSprint('Licorne', 'C');
    assert.deepEqual((await store.listSprints('Licorne')).map((s) => s.label), ['C', 'B', 'A']);
  });

  test('aucun sprint : liste vide', async () => {
    assert.deepEqual(await store.listSprints('Licorne'), []);
  });
});

describe('résultats — calcul', () => {
  beforeEach(async () => {
    await store.joinTeam('Licorne');
    await store.openSprint('Licorne', 'Sprint 12');
  });

  const vote = (pseudo, note) => store.saveFeeling('Licorne', 'Sprint 12', pseudo, note);

  test('notes 3, 4, 4, 5 sur 5 : 4 votes, moyenne 4, répartition 0/0/1/2/1', async () => {
    await vote('A', 3); await vote('B', 4); await vote('C', 4); await vote('D', 5);
    const r = await store.getSprintResults('Licorne', 'Sprint 12');
    assert.equal(r.votes, 4);
    assert.equal(r.average, 4);
    assert.deepEqual(r.distribution, [0, 0, 1, 2, 1]);
    assert.equal(r.scale, 5);
    assert.equal(r.convertedCount, 0);
  });

  test('notes 2, 4, 5 : moyenne 3,67 (affichée 3,7)', async () => {
    await vote('A', 2); await vote('B', 4); await vote('C', 5);
    const r = await store.getSprintResults('Licorne', 'Sprint 12');
    assert.equal(r.average.toFixed(1), '3.7');
  });

  test('aucun vote : moyenne et répartition nulles', async () => {
    const r = await store.getSprintResults('Licorne', 'Sprint 12');
    assert.deepEqual({ votes: r.votes, average: r.average, distribution: r.distribution, voters: r.voters },
      { votes: 0, average: null, distribution: null, voters: [] });
  });

  test('conversion linéaire : extrêmes conservés, 4 sur 5 → 7,75 sur 10', () => {
    assert.equal(convertNote(1, 5, 10), 1);
    assert.equal(convertNote(5, 5, 10), 10);
    assert.equal(convertNote(4, 5, 10), 7.75);
    assert.equal(convertNote(10, 10, 5), 5);
  });

  test('5 sur 5, 4 et 7 sur 10 : moyenne 7 sur 10, 1 note convertie', async () => {
    await vote('Alice', 5);
    await store.setScale('Licorne', 10);
    await vote('Bob', 4);
    await vote('Carole', 7);
    const r = await store.getSprintResults('Licorne', 'Sprint 12');
    assert.equal(r.average, 7);
    assert.equal(r.convertedCount, 1);
    assert.equal(r.distribution[9], 1);
    assert.equal(r.distribution[3], 1);
    assert.equal(r.distribution.length, 10);
  });

  test('4 sur 5 converti en 7,75 : rangé sur la note 8, moyenne 3,25 avec deux 1 sur 10', async () => {
    await vote('Alice', 4);
    await store.setScale('Licorne', 10);
    await vote('Bob', 1);
    await vote('Carole', 1);
    const r = await store.getSprintResults('Licorne', 'Sprint 12');
    assert.equal(r.average, 3.25);
    assert.equal(r.distribution[7], 1);
    assert.equal(r.distribution[0], 2);
  });

  test('votants triés sans tenir compte de la casse, sans aucune note', async () => {
    await vote('Bob', 1); await vote('alice', 2); await vote('Carole', 5);
    const r = await store.getSprintResults('Licorne', 'Sprint 12');
    assert.deepEqual(r.voters, ['alice', 'Bob', 'Carole']);
    assert.deepEqual(Object.keys(r).sort(), ['average', 'convertedCount', 'distribution', 'label', 'masked', 'missing', 'previous', 'scale', 'voters', 'votes']);
    assert.ok(r.voters.every((v) => typeof v === 'string'));
  });

  test('sprint précédent : résultats sur l\'échelle actuelle', async () => {
    await vote('Alice', 5); await vote('Bob', 5); await vote('Carole', 5);
    await store.openSprint('Licorne', 'Sprint 13');
    await store.setScale('Licorne', 10);
    const r = await store.getSprintResults('Licorne', 'Sprint 12');
    assert.equal(r.label, 'Sprint 12');
    assert.equal(r.average, 10);
    assert.equal(r.scale, 10);
  });

  test('sprint inexistant refusé', async () => {
    await assert.rejects(store.getSprintResults('Licorne', 'Sprint 99'), StoreError);
  });
});

describe('résultats — sprint précédent (tendance)', () => {
  beforeEach(async () => {
    await store.joinTeam('Licorne');
    await store.openSprint('Licorne', 'Sprint 12');
  });

  test('premier sprint : aucun précédent', async () => {
    const r = await store.getSprintResults('Licorne', 'Sprint 12');
    assert.equal(r.previous, null);
  });

  test('précédent avec 3 votes : libellé et moyenne', async () => {
    await store.saveFeeling('Licorne', 'Sprint 12', 'Alice', 2);
    await store.saveFeeling('Licorne', 'Sprint 12', 'Bob', 3);
    await store.saveFeeling('Licorne', 'Sprint 12', 'Carole', 3);
    await store.openSprint('Licorne', 'Sprint 13');
    await store.saveFeeling('Licorne', 'Sprint 13', 'Alice', 5);
    const r = await store.getSprintResults('Licorne', 'Sprint 13');
    assert.deepEqual(r.previous, { label: 'Sprint 12', average: 8 / 3 });
    assert.equal((await store.getSprintResults('Licorne', 'Sprint 12')).previous, null);
  });

  test('précédent sans vote : moyenne nulle', async () => {
    await store.openSprint('Licorne', 'Sprint 13');
    const r = await store.getSprintResults('Licorne', 'Sprint 13');
    assert.deepEqual(r.previous, { label: 'Sprint 12', average: null });
  });

  test('moyenne du précédent convertie à l\'échelle actuelle', async () => {
    for (const pseudo of ['Alice', 'Bob', 'Carole']) await store.saveFeeling('Licorne', 'Sprint 12', pseudo, 4); // 4 sur 5
    await store.openSprint('Licorne', 'Sprint 13');
    await store.setScale('Licorne', 10);
    const r = await store.getSprintResults('Licorne', 'Sprint 13');
    assert.equal(r.previous.average, 7.75);
  });
});

describe('résultats — seuil d\'anonymat', () => {
  beforeEach(async () => {
    await store.joinTeam('Licorne');
    await store.openSprint('Licorne', 'Sprint 12');
  });

  const vote = (pseudo, note, sprint = 'Sprint 12') => store.saveFeeling('Licorne', sprint, pseudo, note);
  const results = (sprint = 'Sprint 12') => store.getSprintResults('Licorne', sprint);

  test('seuil fixé à 3 votes', () => {
    assert.equal(ANONYMITY_MIN, 3);
  });

  for (const [count, missing] of [[0, 3], [1, 2], [2, 1]]) {
    test(`${count} vote(s) : ni moyenne ni répartition, ${missing} manquant(s)`, async () => {
      for (let i = 0; i < count; i++) await vote(`P${i}`, 4);
      const r = await results();
      assert.deepEqual(
        { votes: r.votes, average: r.average, distribution: r.distribution, masked: r.masked, missing: r.missing },
        { votes: count, average: null, distribution: null, masked: true, missing },
      );
      assert.equal(r.voters.length, count);
    });
  }

  test('3 votes : moyenne et répartition renvoyées', async () => {
    await vote('A', 3); await vote('B', 4); await vote('C', 5);
    const r = await results();
    assert.deepEqual(
      { average: r.average, distribution: r.distribution, masked: r.masked, missing: r.missing },
      { average: 4, distribution: [0, 0, 1, 1, 1], masked: false, missing: 0 },
    );
  });

  test('sprint précédent à 2 votes : moyenne du précédent nulle', async () => {
    await vote('A', 3); await vote('B', 4);
    await store.openSprint('Licorne', 'Sprint 13');
    await vote('A', 3, 'Sprint 13'); await vote('B', 4, 'Sprint 13'); await vote('C', 5, 'Sprint 13');
    const r = await results('Sprint 13');
    assert.deepEqual(r.previous, { label: 'Sprint 12', average: null });
    assert.equal(r.average, 4);
  });

  test('conversion sous le seuil : nombre de notes converties renvoyé, sans moyenne', async () => {
    await vote('Alice', 5);
    await store.setScale('Licorne', 10);
    await vote('Bob', 4);
    const r = await results();
    assert.equal(r.convertedCount, 1);
    assert.equal(r.average, null);
    assert.equal(r.distribution, null);
  });
});
