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

const { rattacherAuCoaching, fusionner, COURSE_VIDE } = await import('../lib/app/saison.ts');
const course = (o) => ({ ...COURSE_VIDE, source: 'coach', ...o });
const fiche = (id, nom, date) => course({ cle: `d:${id}`, source: 'dossier', nom, date, fiche: `/app/courses/${id}`, nutrition: `/app/courses/${id}/nutrition` });

test('la fiche d’une course de coaching se range sur elle, sans seconde ligne', () => {
  const connues = [course({ cle: 'c:prepa:2027-05-02:Trail A', nom: 'Trail A', date: '2027-05-02' })];
  const r = rattacherAuCoaching(connues, [fiche('a', 'trail a', '2027-05-02')]);
  assert.equal(r.length, 1);
  assert.equal(r[0].fiche, '/app/courses/a');
  assert.equal(connues[0].fiche, null, 'les courses d’origine ne sont pas touchées');
});

test('deux courses à la même date : la fiche va à celle du même nom ; sans nom commun, elle reste à part', () => {
  const connues = [course({ cle: 'c:a', nom: 'Trail A', date: '2027-05-02' }), course({ cle: 'c:b', nom: 'Trail B', date: '2027-05-02' })];
  assert.equal(rattacherAuCoaching(connues, [fiche('b', 'Trail B', '2027-05-02')]).find((c) => c.cle === 'c:b').fiche, '/app/courses/b');
  assert.equal(rattacherAuCoaching(connues, [fiche('z', 'Autre', '2027-05-02')]).length, 3);
});

test('le calendrier d’un compte aussi range la fiche à la course du même nom', () => {
  const ligne = (id, nom) => ({ id, nom, course_date: '2027-05-02', distance_km: null, dplus_m: null, principale: false, inscription: null,
    ouverture_le: null, lien: null, temps_s: null, rang: null, partants: null, dossier_id: null });
  const r = fusionner([ligne('1', 'Trail A'), ligne('2', 'Trail B')], [{ id: 'x', nom: 'Trail B', date: '2027-05-02', distance_km: 20, dplus_m: 500 }]);
  assert.equal(r.courses.length, 2);
  assert.equal(r.courses.find((c) => c.nom === 'Trail B').fiche, '/app/courses/x');
});
