// Le pont entre l'app d'un coaché et sa fiche (coach, 07/12/2026) : la valeur la plus récente l'emporte, dans les deux sens.
//   node --test scripts/test-reperes-fiche.mjs
import { readFileSync } from 'node:fs';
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

test('le profil affiche les tests gardés tels quels : des valeurs venues de la fiche, sans efforts, ne se perdent pas (coach, 07/12/2026)', async () => {
  const { calculDesTests, saisieDepuis } = await import('../lib/app/profilGratuit.ts');
  const t = { vc: { efforts: [{ duree_s: 0, distance_m: 0 }, { duree_s: 0, distance_m: 0 }], vc_ms: 4.87, d_prime_m: 0, le: '2026-10-25' },
    parole: { fc_seuil1: 158, v_seuil1_ms: 4, le: '2026-10-22' }, fc2: { fc_seuil2: 175, le: '2026-10-27' } };
  const c = calculDesTests(t);
  assert.equal(c?.ok, true);
  assert.equal(c.profil.vc_ms, 4.87);
  assert.equal(c.profil.fc_seuil1, 158);
  assert.equal(c.profil.fc_seuil2, 175);
  assert.equal(c.profil.vc_le, '2026-10-25');
  // L'ancienne voie (relire les champs du formulaire) perdait la vitesse puis refusait la FC au seuil 2.
  const { calculer } = await import('../lib/app/profilGratuit.ts');
  assert.equal(calculer(saisieDepuis(t), '').ok, false);
  assert.equal(calculDesTests({}), null);
});

test('une vitesse critique venue de la fiche, sans les deux efforts : la carte ne dit pas qu’il reste à la mesurer (coach, 07/12/2026)', () => {
  const src = readFileSync(new URL('../components/app/ProfilGratuit.tsx', import.meta.url), 'utf8');
  assert.match(src, /calculDesTests\(gardee\.tests\)/);
  assert.match(src, /profil\?\.vc_ms != null \? 'Tes repères' : 'Il reste ta vitesse critique'/);
});

// 09/12/2026 : la FC qui vient de la fiche (coach, Nolio) sert à la fiche de course sans accord à redonner (le profil la
// montrait, la fiche la laissait en « — »).
test('la FC de la fiche compte comme accordée pour la fiche de course', () => {
  const src = readFileSync(new URL('../lib/app/donneesGratuit.ts', import.meta.url), 'utf8');
  assert.match(src, /consentementFc: Boolean\(data\?\.consentement_fc_le\) \|\| fiche\?\.fc_seuil1 != null \|\| fiche\?\.fc_seuil2 != null/);
});
