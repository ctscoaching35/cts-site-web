// Le pont entre l'app d'un coaché et sa fiche (coach, 07/12/2026) : la valeur la plus récente l'emporte, dans les deux sens.
//   node --test scripts/test-reperes-fiche.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(sp, ctx, next) { try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; } } });
const { testsAvecLaFiche, changementsPourLaFiche } = await import('../lib/app/reperesFichePur.ts');

const fiche = (o = {}) => ({ vc_ms: null, d_prime_m: null, fc_seuil1: null, v_seuil1_ms: null, fc_seuil2: null, reperes_sources: {}, ...o });
const effort = { duree_s: 180, distance_m: 800 };
const vc = (ms, le) => ({ efforts: [effort, effort], vc_ms: ms, d_prime_m: 150, le });

test('un test plus récent que la fiche s’écrit dans la fiche, avec la source « athlete » ; une FC et une vitesse', () => {
  const t = { vc: vc(4.2, '2026-12-07'), fc2: { fc_seuil2: 171, le: '2026-12-07' } };
  const c = changementsPourLaFiche(t, fiche({ vc_ms: 3.9, d_prime_m: 140, reperes_sources: { vc_ms: { le: '2026-11-01', source: 'nolio' } } }));
  assert.equal(c.maj.vc_ms, 4.2);
  assert.equal(c.maj.d_prime_m, 150);
  assert.equal(c.maj.fc_seuil2, 171);
  assert.deepEqual(c.sources.vc_ms, { le: '2026-12-07', source: 'athlete' });
  assert.deepEqual(c.lus.map((x) => x[0]).sort(), ['fc_seuil2', 'vitesse_critique']);
});

test('un test plus ancien que la valeur de la fiche (Nolio, coach) ne l’écrase pas ; une valeur égale n’écrit rien', () => {
  const recente = fiche({ vc_ms: 4.5, d_prime_m: 150, reperes_sources: { vc_ms: { le: '2026-12-05', source: 'nolio' } } });
  assert.deepEqual(changementsPourLaFiche({ vc: vc(4.0, '2026-11-20') }, recente).lus, []);
  const egale = fiche({ vc_ms: 4.2, d_prime_m: 150, reperes_sources: { vc_ms: { le: '2026-12-01', source: 'athlete' } } });
  assert.deepEqual(changementsPourLaFiche({ vc: vc(4.2, '2026-12-07') }, egale).lus, []);
});

test('une fiche sans date reçoit le test ; une FC seule ne touche pas la vitesse', () => {
  const c = changementsPourLaFiche({ parole: { fc_seuil1: 150, v_seuil1_ms: null, le: '2026-12-07' } }, fiche({ fc_seuil1: 140 }));
  assert.equal(c.maj.fc_seuil1, 150);
  assert.ok(!('vc_ms' in c.maj));
});

test('à l’affichage : la valeur plus récente de la fiche remplace le test du compte ; sans date, le test du compte reste', () => {
  const t = { vc: vc(4.0, '2026-11-01'), fc2: { fc_seuil2: 170, le: '2026-11-01' } };
  const f = fiche({ vc_ms: 4.4, d_prime_m: 160, fc_seuil2: 175, reperes_sources: { vc_ms: { le: '2026-12-03', source: 'nolio' } } });
  const vu = testsAvecLaFiche(t, f);
  assert.equal(vu.vc.vc_ms, 4.4, 'la vitesse de Nolio, plus récente');
  assert.equal(vu.vc.d_prime_m, 160);
  assert.deepEqual(vu.vc.efforts, [effort, effort], 'ses efforts sont gardés');
  assert.equal(vu.fc2.fc_seuil2, 170, 'la FC de la fiche n’a pas de date : le test daté du compte reste');
});

test('à l’affichage : une valeur de la fiche que le compte n’a pas apparaît (une vitesse lue dans Nolio) ; sans fiche rien ne change', () => {
  const vu = testsAvecLaFiche({}, fiche({ vc_ms: 4.1, d_prime_m: 120, fc_seuil1: 148, fc_seuil2: 170 }));
  assert.equal(vu.vc.vc_ms, 4.1);
  assert.equal(vu.parole.fc_seuil1, 148);
  assert.equal(vu.fc2.fc_seuil2, 170);
  const t = { fc2: { fc_seuil2: 169, le: '2026-12-01' } };
  assert.equal(testsAvecLaFiche(t, null), t);
});
