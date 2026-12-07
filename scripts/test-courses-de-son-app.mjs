// Les courses du calendrier d'un coaché remontent au coach en « proposer, tu valides » (coach, 07/12/2026).
//   node --test scripts/test-courses-de-son-app.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ resolve(sp, ctx, next) { try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; } } });
const { coursesAVenirDeLApp, sansCellesDeNolio, ID_COURSE_APP } = await import('../lib/app/coursesDeSonAppPur.ts');

const l = (o) => ({ id: '11111111-1111-1111-1111-111111111111', nom: 'Trail du Mont', course_date: '2026-12-20', distance_km: '42.5', dplus_m: 2100, principale: false, inscription: 'dossard', ...o });

test('les courses à venir seulement, « pas pris » écartées, de la plus proche à la plus lointaine', () => {
  const r = coursesAVenirDeLApp([l({ course_date: '2027-03-01', nom: 'B' }), l({ course_date: '2026-11-01', nom: 'passée' }),
    l({ nom: 'pas pris', inscription: 'paspris' }), l({ course_date: '2026-12-20', nom: 'A', principale: true })], '2026-12-07');
  assert.deepEqual(r.map((c) => c.nom), ['A', 'B']);
  assert.equal(r[0].type, 'a');
  assert.equal(r[1].type, 'b');
});

test('la forme de CourseNolio, avec l’origine « app » et un identifiant « app_ »', () => {
  const [c] = coursesAVenirDeLApp([l({})], '2026-12-07');
  assert.equal(c.origine, 'app');
  assert.match(c.id, ID_COURSE_APP);
  assert.equal(c.distance_km, 42.5);
  assert.equal(c.dplus_m, 2100);
  assert.equal(c.chrono, null);
  assert.equal(c.dmoins_m, null);
});

test('une course déjà dans Nolio à la même date n’est pas proposée deux fois', () => {
  const app = coursesAVenirDeLApp([l({}), l({ course_date: '2027-01-10', nom: 'Autre' })], '2026-12-07');
  const nolio = [{ id: 'pcmp_x', nom: 'Trail du Mont', date: '2026-12-20', distance_km: 42, dplus_m: 2000, dmoins_m: null, chrono: null, type: 'a' }];
  assert.deepEqual(sansCellesDeNolio(app, nolio).map((c) => c.nom), ['Autre']);
});

test('un identifiant qui n’est pas « app_ » + uuid est refusé', () => {
  assert.ok(!ID_COURSE_APP.test('pcmp_abc'));
  assert.ok(!ID_COURSE_APP.test('app_1; drop'));
});

test('la page athlète les liste avec « posée dans son app », et Nouvel objectif les lit seulement dans le compte de la fiche', () => {
  const page = readFileSync(new URL('../app/app/coach/athlete/[id]/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /coursesDeSonApp\(a\.compte_id\)/);
  assert.match(page, /posée dans son app/);
  const nouveau = readFileSync(new URL('../app/app/coach/nouveau/page.tsx', import.meta.url), 'utf8');
  assert.match(nouveau, /courseDeSonApp\(suite\.athlete\.compte_id, courseDemandee\)/);
  const lib = readFileSync(new URL('../lib/app/coursesDeSonApp.ts', import.meta.url), 'utf8');
  assert.match(lib, /\.eq\('compte_id', compteId\)\.eq\('id'/);
});

test('l’ouverture de l’espace d’un compte existant monte ses tests dans la fiche, sans bloquer l’ouverture', () => {
  const e = readFileSync(new URL('../lib/app/espaceAthlete.ts', import.meta.url), 'utf8');
  assert.match(e, /testsDuCompteVersLaFiche\(compteId\)\)\.catch/);
  const r = readFileSync(new URL('../lib/app/reperesDeLaFiche.ts', import.meta.url), 'utf8');
  assert.match(r, /j\.consentementFc \? j\.tests/);
});
