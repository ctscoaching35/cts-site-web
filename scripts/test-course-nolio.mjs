// Une course saisie une seule fois, entre Nolio et l'app d'un coaché (demande du coach du 14/12/2026). Cas fictifs.
//   node --test scripts/test-course-nolio.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
const RACINE = new URL('..', import.meta.url).pathname;
registerHooks({ resolve(sp, ctx, next) {
  if (sp.startsWith('@/')) return next(pathToFileURL(`${RACINE}${sp.slice(2)}.ts`).href, ctx);
  try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; }
} });
const { competitionDe, coursesDeNolioAMontrer, empreinteDe } = await import('../lib/app/courseNolioPur.ts');
const { COURSE_VIDE } = await import('../lib/app/saison.ts');

const nolio = (id, nom, date) => ({ id, nom, date, distance_km: 30, dplus_m: 1200, dmoins_m: null, chrono: null, type: 'a' });
const course = (source, nom, date) => ({ ...COURSE_VIDE, cle: `${source}:${nom}`, source, nom, date });

test('une compétition de Nolio se voit dans l’app, avec sa distance et sa place', () => {
  const [c] = coursesDeNolioAMontrer([nolio('pcmp_1', 'Trail A', '2027-05-02')], new Set(), [], []);
  assert.deepEqual([c.cle, c.source, c.km, c.dplus, c.principale], ['c:nolio:pcmp_1', 'coach', 30, 1200, true]);
});

test('pas de doublon : ni ce que l’app a écrit, ni un objectif déjà là, ni une course saisie sous un autre nom', () => {
  const n = [nolio('pcmp_1', 'Trail A', '2027-05-02')];
  assert.equal(coursesDeNolioAMontrer(n, new Set(['pcmp_1']), [], []).length, 0);
  assert.equal(coursesDeNolioAMontrer(n, new Set(), [course('coach', 'Objectif', '2027-05-02')], []).length, 0);
  assert.equal(coursesDeNolioAMontrer(n, new Set(), [], [course('saisie', 'Mon trail', '2027-05-02')]).length, 0);
  // Au même nom, la ligne ne porte que son inscription : la course de Nolio reste, et les deux n'en font qu'une.
  assert.equal(coursesDeNolioAMontrer(n, new Set(), [], [course('saisie', 'trail a', '2027-05-02')]).length, 1);
});

test('ce que Nolio reçoit : trail ou course à pied, principale ou secondaire, sans mesure inventée', () => {
  const trail = competitionDe({ nom: 'Trail A', course_date: '2027-05-02', distance_km: '30', dplus_m: 1200, principale: true });
  assert.deepEqual([trail.sport, trail.goal_type, trail.distance.value, trail.elevation_gain.value], ['spt_YprHS7jgV5vdsz0', 'a', 30, 1200]);
  const route = competitionDe({ nom: 'Semi', course_date: '2027-05-02', distance_km: 21.1, dplus_m: 40, principale: false });
  assert.deepEqual([route.sport, route.goal_type], ['spt_kNYHjuEzDJRiYCX', 'b']);
  const nu = competitionDe({ nom: 'Course', course_date: '2027-05-02', distance_km: null, dplus_m: null, principale: null });
  assert.equal('distance' in nu || 'elevation_gain' in nu, false);
});

test('la compétition ne se récrit que si le nom, la date, le parcours ou la place changent', () => {
  const l = { nom: 'Trail A', course_date: '2027-05-02', distance_km: 30, dplus_m: 1200, principale: false };
  assert.equal(empreinteDe(l), empreinteDe({ ...l, distance_km: '30' }));
  assert.notEqual(empreinteDe(l), empreinteDe({ ...l, course_date: '2027-05-09' }));
});

test('une réponse au point lue dans Nolio fait taire « pas de réponse depuis 2 dimanches »', async () => {
  const { signauxAContacter } = await import('../lib/app/identiteAthlete.ts');
  const fiche = { mode: 'coaching', nolio_athlete_id: 'usr_x', cree_le: '2026-10-01', semaine_reponse: { le: '2026-11-22' } };
  const silence = (f) => signauxAContacter({ fiche: f }, '2026-12-14').some((s) => s.cle === 'silence');
  assert.equal(silence(fiche), true);
  assert.equal(silence({ ...fiche, repondu_le: '2026-12-13' }), false);
});
