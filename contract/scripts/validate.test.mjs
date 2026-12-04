// Chaque test travaille sur une copie du contrat, la fausse, et vérifie que la validation le détecte.
import assert from 'node:assert/strict';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateContract } from './validate.mjs';

const source = resolve(fileURLToPath(import.meta.url), '..', '..');
const copies = [];
after(() => copies.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function copyContract() {
  const dir = mkdtempSync(join(tmpdir(), 'contract-'));
  copies.push(dir);
  for (const entry of ['openapi.yaml', 'asyncapi.yaml', 'redocly.yaml', 'schemas', 'examples']) {
    if (existsSync(join(source, entry))) {
      cpSync(join(source, entry), join(dir, entry), { recursive: true });
    }
  }
  return dir;
}

function editJson(dir, path, change) {
  const file = join(dir, path);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  change(data);
  writeFileSync(file, JSON.stringify(data));
}

function editText(dir, path, from, to) {
  const file = join(dir, path);
  const text = readFileSync(file, 'utf8');
  assert.ok(text.includes(from), `${path} ne contient pas ${from}`);
  writeFileSync(file, text.replace(from, to));
}

const hasError = (errors, ...parts) => errors.some((e) => parts.every((p) => e.includes(p)));

test('le contrat livré est valide', async () => {
  const { errors, stats } = await validateContract(source);
  assert.deepEqual(errors, []);
  assert.ok(stats.schemas >= 2);
  assert.ok(stats.examples >= 2);
});

test('un exemple non conforme à son schéma est signalé avec son fichier', async () => {
  const dir = copyContract();
  editJson(dir, 'examples/health-response/up.json', (s) => {
    s.status = 'DOWN';
  });
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'examples/health-response/up.json', 'status'), errors.join('\n'));
});

test('un champ non décrit par le contrat est refusé', async () => {
  const dir = copyContract();
  editJson(dir, 'examples/health-response/up.json', (s) => {
    s.version = '1.0';
  });
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'examples/health-response/up.json', 'version'), errors.join('\n'));
});

test('une charge utile sans exemple est signalée', async () => {
  const dir = copyContract();
  rmSync(join(dir, 'examples/health-response'), { recursive: true });
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'examples/health-response/', 'aucun exemple'), errors.join('\n'));
});

test("un dossier d'exemples sans schéma est signalé", async () => {
  const dir = copyContract();
  mkdirSync(join(dir, 'examples/inconnu'));
  writeFileSync(join(dir, 'examples/inconnu/a.json'), '{}');
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'examples/inconnu/', 'aucun schéma'), errors.join('\n'));
});

test('un $id différent du nom de fichier est refusé', async () => {
  const dir = copyContract();
  editJson(dir, 'schemas/health-response.json', (s) => {
    s.$id = 'health.json';
  });
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'schemas/health-response.json', '$id'), errors.join('\n'));
});

test('une opération hors de la surface prévue est refusée', async () => {
  const dir = copyContract();
  editText(
    dir,
    'openapi.yaml',
    '\ncomponents:',
    `
  /api/admin/teams:
    get:
      operationId: listAllTeams
      responses:
        '200':
          description: Teams.
          content:
            application/json:
              schema:
                $ref: './schemas/health-response.json'

components:`,
  );
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'GET /api/admin/teams'), errors.join('\n'));
});

test('la route de santé est obligatoire', async () => {
  const dir = copyContract();
  editText(dir, 'openapi.yaml', '/api/health:', '/api/sante:');
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'doit contenir GET /api/health'), errors.join('\n'));
});

test("une réponse d'erreur nommée sans exemple est signalée", async () => {
  const dir = copyContract();
  for (const file of readdirSync(join(dir, 'examples/problem'))) {
    if (file.startsWith('bad-request')) rmSync(join(dir, 'examples/problem', file));
  }
  writeFileSync(
    join(dir, 'examples/problem/autre.json'),
    JSON.stringify({ title: 'Bad Request', status: 400, detail: 'x' }),
  );
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'bad-request*.json', 'BadRequest'), errors.join('\n'));
  assert.ok(hasError(errors, 'examples/problem/autre.json', 'commencer'), errors.join('\n'));
});

test('un document OpenAPI invalide est refusé', async () => {
  const dir = copyContract();
  editText(dir, 'openapi.yaml', 'openapi: 3.2.0', 'openapi: 9.9.9');
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'openapi.yaml'), errors.join('\n'));
});

test('asyncapi.yaml présent : un message non prévu est refusé', async () => {
  const dir = copyContract();
  writeFileSync(
    join(dir, 'asyncapi.yaml'),
    `asyncapi: 3.1.0
info:
  title: Test
  version: 1.0.0
channels:
  team:
    address: /ws/teams/{name}
    parameters:
      name: {}
    messages:
      ping:
        $ref: '#/components/messages/ping'
operations:
  receivePing:
    action: receive
    channel:
      $ref: '#/channels/team'
    messages:
      - $ref: '#/channels/team/messages/ping'
components:
  messages:
    ping:
      name: ping
      payload:
        type: object
`,
  );
  const { errors, stats } = await validateContract(dir);
  assert.equal(stats.asyncapi, true);
  assert.ok(hasError(errors, 'asyncapi.yaml', 'ping'), errors.join('\n'));
});

test('les résultats refusent toute association pseudo → note (anonymat)', async () => {
  const dir = copyContract();
  editJson(dir, 'examples/sprint-results/clos-quatre-votes.json', (s) => {
    s.notes = { alice: 3, Bob: 4 };
  });
  editJson(dir, 'examples/sprint-results/ouvert-quatre-votes.json', (s) => {
    s.voters = [{ pseudo: 'alice', note: 3 }];
  });
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'clos-quatre-votes.json', 'notes'), errors.join('\n'));
  assert.ok(hasError(errors, 'ouvert-quatre-votes.json', 'voters'), errors.join('\n'));
});

test("l'état d'équipe refuse la note d'un autre pseudo", async () => {
  const dir = copyContract();
  editJson(dir, 'examples/team-state/sprint-ouvert-avec-ma-note.json', (s) => {
    s.sprint.feelings = [{ pseudo: 'Bob', note: 2 }];
  });
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'sprint-ouvert-avec-ma-note.json', 'feelings'), errors.join('\n'));
});

test('asyncapi.yaml livré : teamChanged ne peut pas devenir un message entrant', async () => {
  const dir = copyContract();
  editText(
    dir,
    'asyncapi.yaml',
    'sendTeamChanged:\n    action: send',
    'sendTeamChanged:\n    action: receive',
  );
  const { errors } = await validateContract(dir);
  assert.ok(hasError(errors, 'teamChanged', 'send'), errors.join('\n'));
});
