#!/usr/bin/env node
/**
 * RANGER LES OBJECTIFS PASSÉS (22/12/2026) : l'alerte « sous le plan » s'arrête avec la course, le libellé des courses
 * courues est un cumul, les passés se rangent à part dans « Tes objectifs majeurs » et sur la page d'un athlète (v8).
 * Lignes fictives, sans réseau.
 *
 *   node --test scripts/test-ranger-les-objectifs-passes.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) return nextResolve(new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href, context);
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const { sousLePlanTroisSemaines } = await import('../lib/app/sousLePlan.ts');
const { departagerLesObjectifs } = await import('../lib/app/pageAthleteSimple.ts');
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

const sem = (numero, tenue, ecrite = '2027-03-01') => ({ numero, realise: { charge_prevue: 100, charge_tenue: tenue }, ecrite_le: ecrite });
const TROIS = [sem('S4', 50), sem('S3', 60), sem('S2', 70)];

test('sous le plan : l’alerte reste pour une course à venir, plus après la course', () => {
  assert.equal(sousLePlanTroisSemaines(TROIS, '2027-03-03', '2027-03-20'), true);
  assert.equal(sousLePlanTroisSemaines(TROIS, '2027-03-03', '2027-03-03'), true);
  assert.equal(sousLePlanTroisSemaines(TROIS, '2027-03-03', '2027-03-02'), false);
  assert.equal(sousLePlanTroisSemaines(TROIS, '2027-03-03', null), false);
  assert.equal(sousLePlanTroisSemaines([sem('S4', 90), ...TROIS.slice(1)], '2027-03-03', '2027-03-20'), false);
});

test('l’accueil du coaché dit les courses courues en cumul, sans « cette saison »', () => {
  assert.doesNotMatch(lire('components/app/AccueilCoache.tsx'), /cette saison/);
});

test('la page d’un athlète (chemin v8) et « Tes objectifs majeurs » séparent les passés', () => {
  const o = [{ id: 'a', course_date: '2027-01-01' }, { id: 'b', course_date: '2027-06-01' }, { id: 'c', course_date: '2027-03-03' }];
  const { aVenir, passes } = departagerLesObjectifs(o, '2027-03-03');
  assert.deepEqual(aVenir.map((x) => x.id), ['b', 'c']);
  assert.deepEqual(passes.map((x) => x.id), ['a']);
  assert.match(lire('app/app/plan/page.tsx'), /partagesParDate\.aVenir\.map/);
  assert.doesNotMatch(lire('app/app/plan/page.tsx'), /'Passé'/);
  assert.match(lire('app/app/coach/athlete/[id]/page.tsx'), /departagerLesObjectifs\(objectifs, jour\)\.aVenir\.map/);
});
