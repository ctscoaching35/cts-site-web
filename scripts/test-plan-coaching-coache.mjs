/**
 * L'app du coaché ne change pas quand le coach génère un plan de coaching (22/12/2026) : le plan vit dans `plans_coaching`, la ligne `plans`
 * de l'objectif (lue par plansDuCompte, la course, la fiche de course, la saison) garde son schéma, ses paramètres et ses données.
 * Les lectures du schéma 101 dans plansDuCompte restent, inoffensives : aucune ligne n'a ce schéma.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const source = lire('lib/app/contexte.ts');
const corps = source.slice(source.indexOf('export async function plansDuCompte'), source.indexOf('export async function objectifAVenir'));

test('plansDuCompte lit le schéma des objectifs suivis et garde son filtre 101, inoffensif', () => {
  assert.match(corps, /plans\(course_nom, course_date, schema\)/);
  const suivis = corps.slice(corps.indexOf('const suivis'));
  assert.match(suivis, /\.filter\(\(p\) => p\.schema !== SCHEMA_COACHING/);
});

test('la génération n’écrit jamais la ligne `plans` de l’objectif : seule la table plans_coaching reçoit le plan', () => {
  for (const f of ['lib/app/planCoaching.ts', 'lib/app/planCoachingEnvoi.ts', 'lib/app/planCoachingStockage.ts']) {
    assert.doesNotMatch(lire(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), /from\('plans'\)\s*\.(update|upsert|insert|delete)/, f);
  }
});
