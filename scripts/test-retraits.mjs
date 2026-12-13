// L'athlète retire librement ses courses (13/12/2026).
//   node --test scripts/test-retraits.mjs
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(sp, ctx, next) { try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; } } });
const { cleRetrait, sansRetirees } = await import('../lib/app/retraitsPur.ts');
const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const courses = [
  { cle: 'c:objectif', date: '2027-09-12', plan: 'p1' },
  { cle: 'c:prepa:2027-05-02:Trail', date: '2027-05-02' },
  { cle: 'd:abc', date: '2027-06-01' },
];

test('une course retirée ne se montre plus ; une autre date n’est pas cachée', () => {
  const cles = new Set([cleRetrait(courses[1]), cleRetrait({ cle: 'd:abc', date: '2026-06-01' })]);
  assert.deepEqual(sansRetirees(courses, cles).map((c) => c.cle), ['c:objectif', 'd:abc']);
});

test('un objectif dont le retrait attend le coach ne se montre plus ; « Le garder » le remet', () => {
  assert.deepEqual(sansRetirees(courses, new Set(), new Set(['p1'])).length, 2);
  assert.deepEqual(sansRetirees(courses, new Set(), new Set()).length, 3);
});

test('le câblage : toute course se retire, le coach est informé, aucune fiche supprimée', () => {
  assert.match(lire('components/app/saison/CalendrierSaison.tsx'), /const retirable = disponible;/);
  const action = lire('lib/app/actionsSaison.ts');
  assert.match(action, /demanderRetrait\(plan\)/);
  assert.ok(!/from\('courses_gratuites'\)\s*\.delete/.test(action), 'aucune fiche supprimée');
  assert.match(lire('app/app/coach/athlete/[id]/page.tsx'), /Retirées de son calendrier/);
  assert.match(lire('supabase/migrations/20261213100000_courses_retirees.sql'), /enable row level security/);
});
