/**
 * La police du site est rangée dans le dépôt (03/12/2026, deux échecs de construction sur Vercel quand Google Fonts ne
 * répondait pas) : plus de next/font/google ; les deux fichiers Montserrat sont dans public/polices et déclarés dans
 * app/globals.css. Aucun réseau.
 *
 *   node --test scripts/test-police-locale.mjs
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');

test('la construction ne va plus chercher la police chez Google', () => {
  assert.ok(!lire('app/layout.tsx').includes('next/font/google'));
});

test('Montserrat est dans le dépôt et déclarée, latin et latin étendu, graisses 300 à 900', () => {
  for (const f of ['montserrat-latin.woff2', 'montserrat-latin-ext.woff2']) {
    const chemin = `${RACINE}public/polices/${f}`;
    assert.ok(existsSync(chemin) && statSync(chemin).size > 20_000, f);
    assert.equal(readFileSync(chemin).subarray(0, 4).toString('latin1'), 'wOF2', f);
  }
  const css = lire('app/globals.css');
  assert.equal((css.match(/font-family: 'Montserrat';/g) ?? []).length, 2);
  assert.match(css, /font-weight: 300 900;/);
  assert.match(css, /--font-montserrat: 'Montserrat';/);
  assert.match(lire('app/layout.tsx'), /rel="preload" href="\/polices\/montserrat-latin\.woff2"/);
});
