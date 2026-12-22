#!/usr/bin/env node
/**
 * La campagne d'essais du 22/12/2026 : un test par défaut trouvé. Cas fictifs, sans réseau ni base.
 *
 *   node --test scripts/test-campagne-22-12.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const data = (code) => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
// Les accès de « Tes tests », remplacés par un monde en mémoire.
const STUBS = {
  'next/cache': 'export const revalidatePath = () => {};',
  './coaching': 'export const accordDeLAthlete = async () => true; export const ficheAthlete = async () => globalThis.monde.fiche; export const marquerTestsLus = async () => {};',
  './demandes': 'export const ficheDuCompte = async () => (globalThis.monde.fiche ? { id: "a", coach_id: "c" } : null);',
  './ecriture': `export const objectifEcrit = async () => null; export const plansALaMain = async () => new Set();
    export const zonesDeLaFicheVersNolio = async () => {}; export const zonesVersNolio = async () => {};`,
  './dossier': 'export const modifierLesChamps = async (s, id, maj) => { globalThis.monde.ecrits.push(maj); return { error: null }; };',
  './supabase': `const requete = (table) => { const q = { select: () => q, eq: () => q,
      maybeSingle: async () => ({ data: table === 'plans' ? { id: 'p' } : table === 'zones' ? globalThis.monde.zones : table === 'coaching' && globalThis.monde.fiche ? { plan_id: 'p' } : null }),
      upsert: async (l) => { globalThis.monde.ecrits.push(l); return { error: null }; } }; return q; };
    export const clientServeur = async () => ({ auth: { getClaims: async () => ({ data: { claims: { sub: 'u' } } }) }, from: requete });
    export const clientService = () => ({ from: requete });`,
};
registerHooks({
  resolve(s, c, suite) {
    if (c.parentURL?.endsWith('/actionsZones.ts') && STUBS[s]) return data(STUBS[s]);
    if (s.startsWith('@/')) return suite(pathToFileURL(`${RACINE}${s.slice(2)}.ts`).href, c);
    try {
      return suite(s, c);
    } catch (e) {
      if (s.startsWith('.') && !s.endsWith('.ts')) return suite(`${s}.ts`, c);
      throw e;
    }
  },
});
const importer = (f) => import(`${RACINE}${f}`);
const C = await importer('lib/app/courseLibre.ts');
const S = await importer('lib/app/saison.ts');
const P = await importer('lib/app/profilGratuit.ts');
const G = await importer('lib/app/coachingRegles.ts');
const F = await importer('lib/app/reperesFichePur.ts');
const plan = await importer('lib/plan.ts');
const Z = await importer('lib/app/actionsZones.ts');
const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');

const saisie = (temps, distance = '10', dplus = '200') => ({ nom: '', date: '2027-03-14', temps, distance, dplus });
const demande = (...a) => C.construireDemande(saisie(...a), { reperes: null });
const reponse = (course) => ({ course: { classe: 'vallonne', distance_km: 10, dplus_m: 200, date: '2027-03-14', temps_cible: '45 min', temps_cible_h: 0.75,
  classe_libelle: 'x', ...course }, determinants: { physio: { puces: [] } }, effort_jour_j: { plat: { libelle: '' }, cote: { libelle: '' }, descente: '' },
  profil: {}, seances_types: [] });
const moteur = (course) => { const appels = []; const f = async (u, o) => { appels.push(o); return new Response(JSON.stringify(reponse(course))); }; return { f, appels }; };

test('1. « 45:00 » sur un 10 km part comme 45 minutes, jamais 45 heures ; un ultra garde ses heures', () => {
  for (const [brut, envoye] of [['45:00', '0h45'], ['45:30', '0h46'], ['30:00', '0h30'], ['45', '0h45'], ['52', '0h52'], ['90', '1h30']]) {
    assert.equal(demande(brut).temps_cible, envoye, brut);
  }
  assert.equal(demande('45:00', '170', '10000').temps_cible, '45:00');
  assert.equal(demande('2h15', '18', '540').temps_cible, '2h15');
  // Le même temps visé, depuis le questionnaire du coaching.
  const c = { ...plan.champsVides, distance_km: '10', dplus_m: '200', temps_cible: '45:00' };
  assert.equal(plan.intakePourApi(c).temps_cible, '0h45');
  assert.equal(plan.lireTemps('45:00', { km: '10', dplus: '200' }), 0.75);
});

test('2. Un résultat « 45:30 » sur une course courte se garde en 45 min 30 ; « 4h » se lit ; sans distance, on demande', () => {
  const temps = (t, course) => S.lireModification({ temps: t }, course);
  assert.equal(temps('45:30', { km: 10, dplus: 200 }).colonnes.temps_s, 2730);
  assert.equal(temps('4h', { km: 42, dplus: 1800 }).colonnes.temps_s, 14400);
  assert.equal(temps('45:30', { km: 170, dplus: 10000 }).colonnes.temps_s, 163800);
  assert.match(temps('45:30', {}).message, /45 min/);
  assert.equal(S.texteTemps(2730).replace(/\s/g, ' '), '45 min 30');
  assert.equal(temps(S.texteTemps(2730), { km: 10 }).colonnes.temps_s, 2730);
});

const formulaire = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

test('3. « Tes tests » : deux FC qui se contredisent sont refusées, pour un acheteur comme pour un coaché', async () => {
  const mots = /entre 85 et 93 %/;
  for (const monde of [{ fiche: null, zones: { plan_id: 'p', fc_seuil1: 175, fc_seuil2: null } },
    { fiche: { fc_seuil1: 175, fc_seuil2: null, reperes_sources: {} }, zones: null }]) {
    globalThis.monde = { ...monde, ecrits: [] };
    const r = await Z.enregistrerFcSeuil2('p', null, formulaire({ fc: '150', consentement: 'on' }));
    assert.equal(r.ok, false);
    assert.match(r.message, mots);
    assert.deepEqual(globalThis.monde.ecrits, []);
    assert.equal((await Z.enregistrerFcSeuil2('p', null, formulaire({ fc: '195' }))).ok, true);
  }
  globalThis.monde = { fiche: null, zones: { plan_id: 'p', fc_seuil1: null, fc_seuil2: 150 }, ecrits: [] };
  assert.match((await Z.enregistrerParole('p', null, formulaire({ fc: '175' }))).message, mots);
});

test('4. Un coaché dont la vitesse critique vient de sa fiche peut saisir sa FC au seuil 2', () => {
  const gardes = F.testsAvecLaFiche({}, { vc_ms: 4, d_prime_m: 200, fc_seuil1: null, v_seuil1_ms: null, fc_seuil2: null,
    reperes_sources: { vc_ms: { le: '2026-12-01', source: 'coach' } } });
  const r = P.calculer({ ...P.saisieDepuis(gardes), fc2: '170' }, '2026-12-22', gardes);
  assert.ok(r.ok, r.message);
  assert.equal(r.tests.fc2.fc_seuil2, 170);
  assert.equal(r.tests.vc.vc_ms, 4);
  assert.equal(P.calculer({ ...P.SAISIE_VIDE, fc2: '170' }, '2026-12-22').ok, false);
  for (const f of ['components/app/ProfilGratuit.tsx', 'lib/app/actionsGratuit.ts']) assert.match(lire(f), /calculer\([^;]*(gardee\?\.tests|testsAvecLaFiche)/, f);
});

test('5. Une allure enregistrée se réaffiche telle quelle, jamais « 5:60 »', () => {
  for (let t = 150; t <= 720; t++) {
    const al = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    assert.equal(P.saisieDepuis(P.calculer({ ...P.SAISIE_VIDE, fc1: '150', al1: al }, 'x').tests).al1, al);
  }
});

test('7. Des valeurs impossibles sont refusées avant d’appeler le moteur', async () => {
  for (const [t, km, dplus] of [['1h', '170', '10000'], ['48h', '10', '200'], ['1h', '1', '30000']]) {
    const { f, appels } = moteur();
    const r = await C.appelerCourseLibre(demande(t, km, dplus), null, f);
    assert.equal(r.ok, false, `${t} ${km} ${dplus}`);
    assert.match(r.message, /vérifie/);
    assert.equal(appels.length, 0);
  }
  const { f, appels } = moteur();
  assert.equal((await C.appelerCourseLibre(demande('45:00'), null, f)).ok, true);
  assert.equal(JSON.parse(appels[0].body).temps_cible, '0h45');
  assert.equal(S.lireModification({ km: '1', dplus: '30000' }).ok, false);
  assert.equal(S.lireModification({ temps: '1h' }, { km: 170, dplus: 10000 }).ok, false);
});

test('8. « 1 800 », « 540m » : le D+ se lit, à la fiche, au calendrier et au questionnaire', async () => {
  assert.equal(demande('3h', '18,5 km', '1 800').dplus_m, 1800);
  assert.equal(demande('3h', '18', '540m').dplus_m, 540);
  assert.equal(S.lireModification({ dplus: '1 800' }).colonnes.dplus_m, 1800);
  assert.equal(S.lireModification({ dplus: '540m' }).colonnes.dplus_m, 540);
  assert.equal((await importer('lib/questionnairePlan.ts')).nombre('1 800'), 1800);
  assert.equal(S.lireModification({ dplus: '12 5' }).ok, false);
  assert.ok(!/type="number"[^>]*value=\{v\.(km|dplus)\}/.test(lire('components/app/saison/CalendrierSaison.tsx')));
});

test('9. L’intro du coaching ne promet plus l’expérience, et la même voix avant et après l’envoi', () => {
  const q = G.QUESTIONS_COACHING;
  assert.ok(!q.dejaConnu.includes('expérience'));
  assert.match(q.intro, /on t’appelle/);
  assert.match(q.apres, /On t’appelle/);
});

test('10. Calendrier : la course du jour s’ajoute ; une date trop lointaine le dit', () => {
  const jour = '2026-12-22';
  assert.equal(S.lireNouvelle({ nom: 'A', date: jour }, jour).ok, true);
  assert.equal(S.lireNouvelle({ nom: 'A', date: '2026-12-21' }, jour).message, S.MESSAGES.date);
  assert.equal(S.lireNouvelle({ nom: 'A', date: '2030-06-01' }, jour).message, S.MESSAGES.tropLoin);
});

const DEMANDE = { nom: 'Camille Essai', naissance: '1990', ville: 'Rennes', course_depuis: '1_3', seances: '3', volume_hebdo_actuel: '4h30',
  sortie_longue_actuelle: '1h30', objectif_court: 'Trail des essais', telephone: '06 12 34 56 78', moments: ['lun_matin'] };
const lue = (m) => G.lireDemande({ ...DEMANDE, ...m }, { experienceConnue: null, anneeCourante: 2026 });

test('11. Coaching : une sortie longue ne dépasse pas le volume ; à 18 ans ou moins, l’accord se confirme', () => {
  assert.match(lue({ volume_hebdo_actuel: '2h', sortie_longue_actuelle: '5h' }).message, /dépasse ton volume/);
  assert.equal(lue({ volume_hebdo_actuel: '2h', sortie_longue_actuelle: '2h' }).ok, true);
  assert.match(lue({ naissance: '2011' }).message, /représentant légal/);
  assert.equal(lue({ naissance: '2011', accord_parental: true }).demande.reponses.accord_representant, true);
  assert.equal(lue({}).demande.reponses.accord_representant, undefined);
  assert.match(lire('components/app/FormulaireCoaching.tsx'), /accord_parental: v\.accord_parental/);
});

test('12. Une trace hors des distances annoncées (1 à 500 km) n’est pas gardée', async () => {
  for (const km of [600, 0.1]) {
    const r = await C.appelerCourseLibre({ date_course: '2027-03-14', temps_cible: '38h' }, new Blob(['<gpx/>']), moteur({ distance_km: km, temps_cible_h: 38 }).f);
    assert.equal(r.ok, false, String(km));
    assert.match(r.message, /1 à 500 km/);
  }
});
