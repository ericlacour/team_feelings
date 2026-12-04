// La charte du front reprend les variables CSS du prototype (web/style.css) sans les réécrire.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

/** Valeur comparable quelle que soit la mise en forme (Prettier : guillemets, retours à la ligne). */
const normalize = (value) =>
  value.replace(/'/g, '"').replace(/\s+/g, ' ').replace(/\(\s/g, '(').replace(/\s\)/g, ')').trim();

/** Les propriétés personnalisées déclarées dans le bloc `:root` d'une feuille, dans l'ordre. */
export function rootVariables(css) {
  const root = css.match(/:root\s*\{([^}]*)\}/);
  assert.ok(root, 'bloc :root introuvable');
  return Object.fromEntries(
    [...root[1].replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(
      ([, name, value]) => [name, normalize(value)],
    ),
  );
}

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('les variables de la charte sont celles du prototype, avec les mêmes valeurs', () => {
  const prototype = rootVariables(read('../../web/style.css'));
  const front = rootVariables(read('../src/styles/tokens.css'));
  assert.ok(Object.keys(prototype).length > 20);
  assert.deepEqual(front, prototype);
});

test('les couleurs OVIA, les rayons et la police sont présents', () => {
  const front = rootVariables(read('../src/styles/tokens.css'));
  assert.equal(front['--violine'], '#511227');
  assert.equal(front['--cavalier'], '#82072a');
  assert.equal(front['--point'], '#ff2822');
  assert.equal(front['--radius'], '14px');
  assert.match(front['--police'], /^Aptos/);
});

test('un écart de valeur est détecté', () => {
  const altered = read('../src/styles/tokens.css').replace('#511227', '#000000');
  assert.notDeepEqual(rootVariables(altered), rootVariables(read('../../web/style.css')));
});
