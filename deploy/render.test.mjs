// Cohérence du blueprint Render avec le contrat et le front (design D5 du change deploiement-render-neon).
// Lancement : node --test deploy/ (job contract de la CI).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/**
 * Analyseur limité au sous-ensemble YAML de render.yaml : tables, listes de tables ou de valeurs,
 * valeurs simples (gardées en texte, guillemets retirés) et commentaires.
 */
export function parseYaml(text) {
  const lines = text
    .split('\n')
    .map((raw) => raw.replace(/(^|\s)#.*$/, '').trimEnd())
    .filter((line) => line.trim() !== '')
    .map((line) => ({ indent: line.search(/\S/), text: line.trim() }));
  let i = 0;

  const scalar = (value) => value.replace(/^(["'])(.*)\1$/, '$2');
  const isItem = (line) => line.text === '-' || line.text.startsWith('- ');

  function block(indent) {
    return isItem(lines[i]) ? list(indent) : map(indent);
  }

  function map(indent) {
    const result = {};
    while (i < lines.length && lines[i].indent === indent && !isItem(lines[i])) {
      const match = lines[i].text.match(/^([^:\s][^:]*):(?:\s+(.*))?$/);
      if (!match) throw new Error(`ligne YAML non prise en charge : ${lines[i].text}`);
      const [, key, value] = match;
      i++;
      if (value !== undefined) {
        result[key] = scalar(value);
      } else if (i < lines.length && lines[i].indent > indent) {
        result[key] = block(lines[i].indent);
      } else {
        result[key] = null;
      }
    }
    return result;
  }

  function list(indent) {
    const result = [];
    while (i < lines.length && lines[i].indent === indent && isItem(lines[i])) {
      const rest = lines[i].text.slice(2);
      if (/^[^:\s][^:]*:(\s|$)/.test(rest)) {
        lines[i] = { indent: indent + 2, text: rest };
        result.push(map(indent + 2));
      } else {
        result.push(scalar(rest));
        i++;
      }
    }
    return result;
  }

  const root = lines.length ? block(lines[0].indent) : {};
  if (i !== lines.length) throw new Error(`indentation inattendue : ${lines[i].text}`);
  return root;
}

const blueprint = parseYaml(read('deploy/render.yaml'));
const service = (name) => {
  const found = blueprint.services.find((s) => s.name === name);
  assert.ok(found, `service ${name} absent de render.yaml`);
  return found;
};
const api = service('team-feelings-api');
const app = service('team-feelings-app');

test('deux services seulement : team-feelings-api et team-feelings-app', () => {
  assert.deepEqual(
    blueprint.services.map((s) => s.name),
    ['team-feelings-api', 'team-feelings-app'],
  );
});

test("l'API : Docker depuis backend/, Francfort, offre gratuite, déploiement manuel", () => {
  assert.equal(api.type, 'web');
  assert.equal(api.runtime, 'docker');
  assert.equal(api.rootDir, 'backend');
  read('backend/Dockerfile');
  assert.equal(api.region, 'frankfurt');
  assert.equal(api.plan, 'free');
  assert.equal(api.autoDeployTrigger, 'off');
});

test('le contrôle de santé de Render vise la route de santé du contrat', () => {
  const openapi = read('contract/openapi.yaml');
  const health = openapi.match(/^ {2}(\/\S*health\S*):\s*$/m);
  assert.ok(health, 'route de santé absente de contract/openapi.yaml');
  assert.equal(api.healthCheckPath, health[1]);
});

test('le dossier publié est la sortie du build Angular', () => {
  const angular = JSON.parse(read('frontend/angular.json'));
  const [project, config] = Object.entries(angular.projects)[0];
  const output = config.architect.build.options.outputPath ?? `dist/${project}`;
  const base = typeof output === 'string' ? output : output.base;
  const browser = typeof output === 'string' ? 'browser' : (output.browser ?? 'browser');
  assert.equal(app.rootDir, 'frontend');
  assert.equal(app.staticPublishPath.replace(/^\.\//, ''), `${base}/${browser}`);
});

test('le front : site statique, build de production, déploiement manuel', () => {
  assert.equal(app.type, 'web');
  assert.equal(app.runtime, 'static');
  assert.equal(app.buildCommand, 'npm ci && npm run build');
  const scripts = JSON.parse(read('frontend/package.json')).scripts;
  assert.match(scripts.build, /write-config\.mjs(?! --dev)/);
  assert.match(scripts.build, /inject-csp\.mjs(?! --dev)/);
  assert.equal(app.autoDeployTrigger, 'off');
});

test('NODE_VERSION est la version minimale de engines.node du front', () => {
  const engines = JSON.parse(read('frontend/package.json')).engines.node;
  const minimum = engines.match(/^>=\s*(\d+\.\d+\.\d+)$/);
  assert.ok(minimum, `engines.node attendu sous la forme >=x.y.z : ${engines}`);
  const node = app.envVars.find((v) => v.key === 'NODE_VERSION');
  assert.equal(node?.value, minimum[1]);
});

test('le rechargement de /connexion et /equipe sert index.html', () => {
  assert.deepEqual(app.routes, [{ type: 'rewrite', source: '/*', destination: '/index.html' }]);
});

test('les trois en-têtes de sécurité sont envoyés sur tout le site', () => {
  const headers = Object.fromEntries(
    app.headers.filter((h) => h.path === '/*').map((h) => [h.name, h.value]),
  );
  assert.deepEqual(headers, {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
});

test('les secrets sont demandés à la création : DATABASE_URL, ALLOWED_ORIGINS, API_BASE_URL', () => {
  const secret = (s) => (s.envVars ?? []).filter((v) => v.sync === 'false').map((v) => v.key);
  assert.deepEqual(secret(api), ['DATABASE_URL', 'ALLOWED_ORIGINS']);
  assert.deepEqual(secret(app), ['API_BASE_URL']);
  for (const v of [...api.envVars, ...app.envVars]) {
    assert.ok(v.sync === 'false' || v.value !== undefined, `${v.key} sans valeur ni sync: false`);
    assert.ok(
      !(v.sync === 'false' && v.value !== undefined),
      `${v.key} : valeur d'un secret écrite`,
    );
  }
});

test('aucune chaîne de connexion dans le blueprint', () => {
  assert.doesNotMatch(read('deploy/render.yaml'), /postgres(ql)?:\/\/|jdbc:|npg_|neon\.tech/i);
});

test("l'analyseur lit listes, tables, guillemets et commentaires", () => {
  assert.deepEqual(
    parseYaml('# titre\na:\n  - k: "v" # note\n    l:\n      - x\n  - k: w\nb: c\n'),
    { a: [{ k: 'v', l: ['x'] }, { k: 'w' }], b: 'c' },
  );
  assert.throws(() => parseYaml('a: b\n  c: d\n'), /indentation inattendue/);
});

test('le guide cite les valeurs du blueprint', () => {
  const guide = read('deploy/README.md');
  const expected = [
    api.name,
    app.name,
    api.rootDir,
    app.rootDir,
    api.healthCheckPath,
    app.buildCommand,
    app.staticPublishPath.replace(/^\.\//, ''),
    ...[...api.envVars, ...app.envVars].map((v) => v.key),
    app.envVars.find((v) => v.key === 'NODE_VERSION').value,
    'deploy/render.yaml',
    `node deploy/smoke.mjs --api https://${api.name}.onrender.com --app https://${app.name}.onrender.com`,
  ];
  for (const value of expected) assert.ok(guide.includes(value), value);
  for (const header of app.headers) {
    assert.ok(guide.includes(`${header.name}\` = \`${header.value}`), header.name);
  }
});
