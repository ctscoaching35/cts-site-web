#!/usr/bin/env node
/**
 * LE DOSSIER UNIQUE, ÉTAPE 2 : les champs du dossier de la fiche s'écrivent par la fonction SQL `modifier_dossier`
 * (lib/app/dossier.ts). Cas fictifs : un faux `service` dont `rpc` enregistre les appels, sans réseau ni base.
 *
 *   node --test scripts/test-dossier-etape2.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const { champsDuDossier, modifierDossier, modifierLesChamps, semaineReponse, athleteDuPlan } = await import('../lib/app/dossier.ts');

const ATHLETE = 'athlete-fictif-1';
const COMPTE = 'compte-fictif-1';
function faux(echecSur = null) {
  const appels = [];
  return {
    appels,
    rpc: async (nom, args) => {
      appels.push({ nom, ...args });
      return { data: null, error: echecSur && args.p_champ === echecSur ? { message: 'refusé' } : null };
    },
  };
}

test('l\'assistant pur : seuls les champs du dossier, dans l\'ordre, sans les valeurs indéfinies', () => {
  const liste = champsDuDossier({ nom: 'Fictif', fc_seuil1: 150, programmation: 'main', vc_ms: null, v_seuil1_ms: undefined,
    reperes_sources: { vc_ms: { le: '2026-12-01', source: 'coach' } }, questionnaires: {}, en_attente_profil: false, notes_coach: 'x' });
  assert.deepEqual(liste.map(([c]) => c), ['fc_seuil1', 'vc_ms', 'reperes_sources', 'notes_coach']);
  assert.equal(liste[1][1], null);
  assert.deepEqual(champsDuDossier({ nom: 'A', ancien_le: null, email_app: 'a@b.c' }), []);
  assert.deepEqual(champsDuDossier({}), []);
});

test('modifierDossier : un appel de la fonction avec le champ, la valeur, le « par » et le compte', async () => {
  const s = faux();
  const r = await modifierDossier(s, ATHLETE, 'fc_seuil1', 148, 'coach', COMPTE);
  assert.deepEqual(r, { error: null });
  assert.deepEqual(s.appels, [{ nom: 'modifier_dossier', p_athlete: ATHLETE, p_champ: 'fc_seuil1', p_valeur: 148, p_par: 'coach', p_compte: COMPTE }]);
  await modifierDossier(s, ATHLETE, 'vc_ms', null, 'nolio');
  assert.deepEqual(s.appels[1], { nom: 'modifier_dossier', p_athlete: ATHLETE, p_champ: 'vc_ms', p_valeur: null, p_par: 'nolio', p_compte: null });
});

test('modifierDossier : l\'erreur de la fonction remonte en { error }', async () => {
  const r = await modifierDossier(faux('profil'), ATHLETE, 'profil', { niveau: 'a' }, 'athlete');
  assert.deepEqual(r, { error: { message: 'refusé' } });
});

test('le coach saisit ses valeurs : un appel par champ, « coach », rien pour le reste', async () => {
  const s = faux();
  const r = await modifierLesChamps(s, ATHLETE, { fc_seuil1: 150, vc_ms: 4.1, v_seuil1_ms: null, fc_seuil2: 168 }, 'coach', COMPTE);
  assert.equal(r.error, null);
  assert.deepEqual(s.appels.map((a) => [a.p_champ, a.p_valeur, a.p_par]), [['fc_seuil1', 150, 'coach'], ['vc_ms', 4.1, 'coach'], ['v_seuil1_ms', null, 'coach'], ['fc_seuil2', 168, 'coach']]);
  await modifierDossier(s, ATHLETE, 'reperes_sources', { vc_ms: { le: '2026-12-02', source: 'coach' } }, 'coach', COMPTE);
  assert.equal(s.appels.at(-1).p_champ, 'reperes_sources');
});

test('le test de vitesse critique du coach : vc_ms, d_prime_m puis reperes_sources', async () => {
  const s = faux();
  await modifierLesChamps(s, ATHLETE, { vc_ms: 4.2, d_prime_m: 180, reperes_sources: { vc_ms: { le: '2026-12-01', source: 'test_coach' } } }, 'coach', COMPTE);
  assert.deepEqual(s.appels.map((a) => a.p_champ), ['vc_ms', 'd_prime_m', 'reperes_sources']);
});

test('le profil : toujours le champ « profil » en entier', async () => {
  const s = faux();
  const profil = { experience: 'moyen', seances_max: 4 };
  await modifierLesChamps(s, ATHLETE, { profil }, 'athlete');
  assert.equal(s.appels.length, 1);
  assert.equal(s.appels[0].p_champ, 'profil');
  assert.deepEqual(s.appels[0].p_valeur, profil);
  assert.equal(s.appels[0].p_par, 'athlete');
});

test('aucun appel pour des colonnes hors dossier', async () => {
  const s = faux();
  const r = await modifierLesChamps(s, ATHLETE, { nom: 'Fictif', programmation: 'main', questionnaires: { semaine: null }, nolio_athlete_id: 'usr_x', email_app: 'a@b.c', en_attente_profil: false, ancien_le: null }, 'coach');
  assert.equal(r.error, null);
  assert.equal(s.appels.length, 0);
});

test('un échec arrête la suite et rend l\'erreur (l\'action dit alors « Réessaie »)', async () => {
  const s = faux('vc_ms');
  const r = await modifierLesChamps(s, ATHLETE, { fc_seuil1: 150, vc_ms: 4.1, fc_seuil2: 168 }, 'coach');
  assert.deepEqual(r, { error: { message: 'refusé' } });
  assert.deepEqual(s.appels.map((a) => a.p_champ), ['fc_seuil1', 'vc_ms']);
});

test('les repères repris de Nolio, la nuit : « nolio », FC seuil 1 avec son allure vidée', async () => {
  const s = faux();
  await modifierLesChamps(s, ATHLETE, { fc_seuil1: 152, v_seuil1_ms: null, fc_seuil2: 170, reperes_sources: { fc_seuil1: { le: '2026-12-01', source: 'nolio' } } }, 'nolio');
  assert.ok(s.appels.every((a) => a.p_par === 'nolio'));
  assert.deepEqual(s.appels.map((a) => a.p_champ), ['fc_seuil1', 'v_seuil1_ms', 'fc_seuil2', 'reperes_sources']);
});

test('la réponse du dimanche : le, et seulement les clés dont on dispose', () => {
  assert.deepEqual(semaineReponse('2026-11-29', { jours: ['mardi', 'jeudi', 'dimanche'], jour_sl: 'dimanche', nb_seances: 3, arret: null }),
    { le: '2026-11-29', jours: ['mardi', 'jeudi', 'dimanche'], jour_sl: 'dimanche', nb_seances: 3 });
  assert.deepEqual(semaineReponse('2026-11-29', { jours: [], fatigue_oui: false, arret: 'non', semaines_arret: 2, feu_vert: 'oui', reprise_douleur: 'non' }),
    { le: '2026-11-29', fatigue: false, arret: 'non', semaines_arret: 2, reprise_douleur: 'non', feu_vert: 'oui' });
  assert.deepEqual(semaineReponse('2026-11-29', {}), { le: '2026-11-29' });
});

test('l\'athlète d\'un plan : celui de la ligne coaching, null sans ligne ou en cas d\'erreur', async () => {
  const lecture = (data, jette = false) => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => { if (jette) throw new Error('x'); return { data }; } }) }) }) });
  assert.equal(await athleteDuPlan(lecture({ athlete_id: ATHLETE }), 'plan-1'), ATHLETE);
  assert.equal(await athleteDuPlan(lecture(null), 'plan-1'), null);
  assert.equal(await athleteDuPlan(lecture(null, true), 'plan-1'), null);
});

// Garde-fou : les écritures migrées passent par le dossier, avec le bon « par » ; plus de mise à jour directe des champs du dossier.
const lire = (f) => readFileSync(new URL(`../lib/app/${f}`, import.meta.url), 'utf8');
test('les fichiers migrés appellent le dossier avec le bon « par »', () => {
  const attendu = {
    'actionsCoaching.ts': ["'coach'"], 'actionsObjectifs.ts': ["'athlete'"], 'actionsZones.ts': ["'athlete'"], 'reperesNolio.ts': ["'nolio'"],
    'actionsSuivi.ts': ["'coach'"], 'actionsDemandesCoaching.ts': ["'demande'"], 'ecriture.ts': ["'nolio'", "'dimanche'"],
  };
  // passagesV9.ts : la réponse du dimanche passe par `garderLaReponseDuDimanche` (dossier.ts, par « dimanche »), un seul code (test-dossier-semaine-reponse.mjs).
  assert.match(lire('passagesV9.ts'), /garderLaReponseDuDimanche\(/);
  assert.match(lire('dossier.ts'), /modifierDossier\([^;]*'dimanche'/s);
  for (const [f, pars] of Object.entries(attendu)) {
    const t = lire(f);
    assert.match(t, /from '\.\/dossier'/, f);
    for (const p of pars) assert.ok(new RegExp(`modifier(Dossier|LesChamps)\\([^;]*${p}`, 's').test(t), `${f} : ${p}`);
    assert.doesNotMatch(t, /from\('athletes_coaches'\)\s*\.update\(\{\s*(\.\.\.maj|profil|fc_seuil|vc_ms|d_prime|reperes_sources)/, `${f} : écriture directe restante`);
  }
});
