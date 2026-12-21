/**
 * Le plan d'un coaching (schéma 101) ne doit jamais atteindre les écrans du coaché qui lisent un plan v1 :
 * « Plan au schéma undefined » faisait tomber la page Courses (21/12/2026).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../lib/app/contexte.ts', import.meta.url), 'utf8');
const corps = source.slice(source.indexOf('export async function plansDuCompte'), source.indexOf('export async function objectifAVenir'));

test('plansDuCompte lit le schéma des objectifs suivis et écarte le plan d’un coaching', () => {
  assert.match(corps, /plans\(course_nom, course_date, schema\)/);
  const suivis = corps.slice(corps.indexOf('const suivis'));
  assert.match(suivis, /\.filter\(\(p\) => p\.schema !== SCHEMA_COACHING/);
});

test('les plans propres du compte écartent déjà les schémas 100 et 101', () => {
  assert.match(corps, /p\.schema !== SCHEMA_VENDU && p\.schema !== SCHEMA_COACHING/);
});
