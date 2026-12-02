#!/usr/bin/env node
/**
 * « MODIFIER MA COURSE » (étape 7, lot 2a, décision du coach du 02/12/2026) : le coaché, ou son coach, change la course de l'objectif majeur en coaching, sous la 9.x ; la règle du
 * moteur (pilote Moteur, 02/12) : les nouvelles valeurs partent avec le MÊME `entree` et le MÊME état ; rien ne repart de zéro. Un coaché INVENTÉ : ni réseau, ni base, ni moteur.
 *
 *   node --test scripts/test-course-objectif.mjs
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const piece = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const PIECES = {
  '/lib/app/supabase.ts': 'export const clientService = () => globalThis.__essai.base; export const clientServeur = async () => globalThis.__essai.base;',
  '/lib/app/ecriture.ts': 'export const objectifEcrit = async () => globalThis.__essai.objectif; export const prevenirCoach = async (...a) => { globalThis.__essai.prevenu.push(a); };',
  '/lib/app/moteurEnLigne.ts': 'export const moteurEstV9 = async () => globalThis.__essai.v9;',
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    const cible = specifier.startsWith('@/') ? pathToFileURL(`${RACINE}${specifier.slice(2)}`).href : specifier;
    let r;
    try {
      r = nextResolve(cible, context);
    } catch (e) {
      if (!/^(file:|\.)/.test(cible) || cible.endsWith('.ts')) throw e;
      r = nextResolve(`${cible}.ts`, context);
    }
    const remplace = Object.keys(PIECES).find((f) => r.url.endsWith(f));
    return remplace ? { url: piece(PIECES[remplace]), shortCircuit: true } : r;
  },
});
const { modifierLaCourseDeLObjectif } = await import(pathToFileURL(`${RACINE}lib/app/modifierCourseObjectif.ts`).href);
const { lireLaSaisie, refusDeLaCourse, lundiQuiVient, courseDuPlan, texteCourseModifiee, avecLaNouvelleCourse } = await import(pathToFileURL(`${RACINE}lib/app/courseDeLObjectif.ts`).href);
const { parametresDuPlanV9 } = await import(pathToFileURL(`${RACINE}lib/app/passeUnPlanV9.ts`).href);

// Un trail déjà démarré, entré le 05/10/2026, avec une course de préparation, sa trace et ce qu'il courait au départ.
const CHAMPS = {
  course_nom: 'Trail inventé', format: 'TM', date_course: '2027-03-06', distance_km: '42', dplus_m: '2000', dmoins_m: '2000', temps_cible: '6h00',
  jours_disponibles: ['mardi', 'jeudi', 'samedi', 'dimanche'], jour_sl: 'dimanche', freq_hebdo: '4',
  entree: '2026-10-05', course_precedente: { date: '2026-09-20', duree_h: 3 }, lu: { sl_min: 150 }, gpx: { montees: [{ dplus_m: 400 }] },
};
const SECONDAIRES = [{ nom: 'Prépa inventée', date: '2027-02-06', distance_km: 20, dplus_m: 600, temps_h: 2.5 }];
const LIGNE = {
  course_nom: 'Trail inventé', course_date: '2027-03-06', intake: { ...CHAMPS, entree: undefined, lu: undefined, gpx: undefined, course_precedente: undefined },
  parametres: { schema: 1, declaree_le: '2026-09-28', champs: CHAMPS, courses_secondaires: SECONDAIRES },
  donnees: { schema: 1, athlete: { nom: 'Camille Essai' }, course: { nom: 'Trail inventé', date: '2027-03-06', distance_km: 42, dplus_m: 2000, dmoins_m: 2000, format: 'TM', format_clair: 'Trail Marathon', temps_cible: '6h00', date_debut_plan: '2026-10-05' } },
};
const CONFIG = { formats: [{ code: 'TC', nom: 'Trail Court' }, { code: 'TM', nom: 'Trail Marathon' }, { code: 'TL', nom: 'Trail Long' }],
  formats_par_distance: [['TC', 30, false], ['TM', 50, true], ['TL', null, false]] };

function essai({ v9 = true, coache = true, ligne = LIGNE, autres = [], objectif = {} } = {}) {
  const ecrits = [];
  const requete = (table) => {
    const filtres = {};
    const q = {};
    for (const m of ['select', 'not', 'is', 'order']) q[m] = () => q;
    q.eq = (k, v) => { filtres[k] = v; return q; };
    q.in = (k, v) => { filtres[k] = v; return q; };
    q.update = (valeurs) => { ecrits.push([table, valeurs]); return q; };
    q.maybeSingle = async () => {
      if (table === 'plans') return { data: ligne, error: null };
      if (table === 'coaching') return { data: { athlete_id: 'a1' }, error: null };
      return { data: null, error: null };
    };
    q.then = (oui, non) => {
      let data = [];
      if (table === 'coaching' && filtres.athlete_id) data = [{ plan_id: 'p1' }, ...autres.map((x, i) => ({ plan_id: `p${i + 2}` }))];
      if (table === 'plans' && Array.isArray(filtres.id)) data = autres.map((x, i) => ({ id: `p${i + 2}`, course_nom: x.nom, course_date: x.date, parametres: x.fond ? { fond: {} } : {} }));
      return Promise.resolve({ data, error: null }).then(oui, non);
    };
    return q;
  };
  globalThis.__essai = {
    v9, prevenu: [], base: { from: requete },
    objectif: { planId: 'p1', coache, coachId: 'coach-1', compteAthlete: 'athlete-1', compteId: 'coach-1', parametres: ligne.parametres, plan: ligne.donnees, ...objectif },
  };
  globalThis.fetch = async () => ({ ok: true, json: async () => CONFIG });
  return ecrits;
}
const ATHLETE = { compteId: 'athlete-1', coachId: null };
const COACH = { compteId: 'coach-1', coachId: 'coach-1' };

test('le coaché déplace sa course : la même ligne change partout où le moteur la lit, avec le même entree et sans toucher à l’état', async () => {
  const ecrits = essai();
  const r = await modifierLaCourseDeLObjectif('p1', { date: '2027-03-20', temps_cible: '5h45' }, ATHLETE);
  assert.equal(r.ok, true, r.message);
  assert.match(r.message, /prochaine semaine écrite/);
  const [[table, maj]] = ecrits;
  assert.equal(table, 'plans');
  assert.equal(ecrits.length, 1);
  // Rien d'autre ne bouge : ni l'état, ni le départ, ni l'état d'écriture.
  for (const cle of ['etat_moteur', 'etat_ecriture', 'demarre_le', 'depart_prevu', 'debut_plan']) assert.ok(!(cle in maj), cle);
  assert.deepEqual([maj.course_date, maj.course_nom, maj.intake.date_course, maj.parametres.champs.date_course, maj.donnees.course.date], ['2027-03-20', 'Trail inventé', '2027-03-20', '2027-03-20', '2027-03-20']);
  assert.equal(maj.parametres.champs.temps_cible, '5h45');
  assert.equal(maj.donnees.course.temps_cible, '5h45');
  // Ce que le site a posé reste : l'entrée, la course d'avant, ce qu'il courait, la trace, ses courses de préparation, sa déclaration.
  for (const cle of ['entree', 'course_precedente', 'lu', 'gpx', 'jours_disponibles']) assert.deepEqual(maj.parametres.champs[cle], CHAMPS[cle], cle);
  assert.deepEqual(maj.parametres.courses_secondaires, SECONDAIRES);
  assert.equal(maj.parametres.declaree_le, '2026-09-28');
  // Les paramètres du moteur à la prochaine écriture : la nouvelle date, le même entree, une seule majeure, la préparation en mineure.
  const envoi = parametresDuPlanV9({ parametres: maj.parametres, profil: {}, coache: true, accordLecture: false, premierLundi: '2026-10-05' }, null);
  assert.deepEqual([envoi.date_course, envoi.entree, envoi.temps_cible, envoi.format], ['2027-03-20', '2026-10-05', '5h45', 'TM']);
  assert.deepEqual(envoi.course_precedente, CHAMPS.course_precedente);
  assert.equal(envoi.courses_mineures.length, 1);
  assert.equal(envoi.courses_mineures[0].date, '2027-02-06');
  // La trace de la modification, et son coach prévenu.
  assert.equal(maj.parametres.course_modifiee.par, 'athlete');
  assert.ok(!Number.isNaN(Date.parse(maj.parametres.course_modifiee.le)));
  assert.equal(globalThis.__essai.prevenu.length, 1);
});

test('la distance change : le format se recalcule d’après /v1/config, et son nom suit', async () => {
  const ecrits = essai();
  const r = await modifierLaCourseDeLObjectif('p1', { date: '2027-03-06', distance_km: '60', dplus_m: '3000' }, COACH);
  assert.equal(r.ok, true, r.message);
  const maj = ecrits[0][1];
  assert.deepEqual([maj.parametres.champs.format, maj.intake.format, maj.donnees.course.format, maj.donnees.course.format_clair], ['TL', 'TL', 'TL', 'Trail Long']);
  // Un D− égal au D+ le suit.
  assert.deepEqual([maj.parametres.champs.distance_km, maj.parametres.champs.dplus_m, maj.parametres.champs.dmoins_m], ['60', '3000', '3000']);
  assert.equal(maj.parametres.course_modifiee.par, 'coach');
  assert.equal(globalThis.__essai.prevenu.length, 0);
});

test('garde-fous : la personne, le plan acheté, la version du moteur', async () => {
  essai();
  assert.equal((await modifierLaCourseDeLObjectif('p1', { date: '2027-03-20' }, { compteId: 'quelqu-un', coachId: null })).message, 'Objectif introuvable.');
  let ecrits = essai({ coache: false });
  const achete = await modifierLaCourseDeLObjectif('p1', { date: '2027-03-20' }, { compteId: 'coach-1', coachId: 'coach-1' });
  assert.deepEqual([achete.ok, achete.message], [false, 'Un plan acheté reste tel quel : sa course ne se modifie pas.']);
  assert.equal(ecrits.length, 0);
  ecrits = essai({ v9: false });
  const v8 = await modifierLaCourseDeLObjectif('p1', { date: '2027-03-20' }, ATHLETE);
  assert.equal(v8.ok, false);
  assert.match(v8.message, /demande à ton coach/);
  assert.equal(ecrits.length, 0);
});

test('garde-fous : course passée, lundi qui vient, course de préparation après, autre majeure croisée', async () => {
  let ecrits = essai({ ligne: { ...LIGNE, parametres: { ...LIGNE.parametres, champs: { ...CHAMPS, date_course: '2026-01-10' } } } });
  assert.match((await modifierLaCourseDeLObjectif('p1', { date: '2027-03-20' }, ATHLETE)).message, /passée/);
  essai();
  assert.match((await modifierLaCourseDeLObjectif('p1', { date: '2026-01-01' }, ATHLETE)).message, /à partir de lundi prochain/);
  essai();
  assert.equal((await modifierLaCourseDeLObjectif('p1', { date: '2027-02-06' }, ATHLETE)).message,
    'Modifie ou retire d’abord ta course de préparation « Prépa inventée » du 06/02 : elle tomberait après l’objectif.');
  ecrits = essai({ autres: [{ nom: 'Ultra inventé', date: '2027-06-12' }, { nom: 'Saison', date: '2027-01-01', fond: true }] });
  assert.equal((await modifierLaCourseDeLObjectif('p1', { date: '2027-06-12' }, COACH)).message,
    'Cette date croise son autre objectif « Ultra inventé » du 12/06 : ce cas n’est pas encore pris en charge.');
  assert.match((await modifierLaCourseDeLObjectif('p1', { date: '2027-07-01' }, ATHLETE)).message, /croise ton autre objectif/);
  assert.equal(ecrits.length, 0);
  // Avant l'autre majeure, sans la croiser : accepté (la saison de fond ne compte pas).
  assert.equal((await modifierLaCourseDeLObjectif('p1', { date: '2027-05-29' }, ATHLETE)).ok, true);
});

test('la saisie : champs vides gardés, chrono lu, route sans distance ni D+', () => {
  const avant = courseDuPlan(LIGNE);
  assert.deepEqual(avant, { nom: 'Trail inventé', date: '2027-03-06', distance_km: '42', dplus_m: '2000', dmoins_m: '2000', temps_cible: '6h00', format: 'TM' });
  assert.deepEqual(lireLaSaisie({}, avant, 'athlete'), { course: avant });
  assert.equal(lireLaSaisie({ temps_cible: '6:00' }, avant, 'athlete').course.temps_cible, '6h00');
  assert.equal(lireLaSaisie({ temps_cible: '5:30' }, avant, 'athlete').course.temps_cible, '5h30');
  assert.match(lireLaSaisie({ temps_cible: 'vite' }, avant, 'athlete').message, /chrono visé/);
  assert.match(lireLaSaisie({ distance_km: '0' }, avant, 'coach').message, /sa course/);
  assert.equal(lireLaSaisie({ dmoins_m: '1800' }, avant, 'athlete').course.dmoins_m, '1800');
  const semi = { ...avant, format: 'R21', distance_km: '21.1', dplus_m: '0', dmoins_m: '' };
  assert.deepEqual(lireLaSaisie({ distance_km: '30', dplus_m: '500', date: '2027-04-04' }, semi, 'athlete').course, { ...semi, date: '2027-04-04' });
});

test('les dates : le lundi qui vient, une date inchangée cette semaine, la trace dite par la carte du coach', () => {
  assert.equal(lundiQuiVient('2026-12-02'), '2026-12-07');
  assert.equal(lundiQuiVient('2026-12-07'), '2026-12-14');
  const avant = courseDuPlan(LIGNE);
  // Une course qui tombe cette semaine garde sa date : son chrono change encore.
  const proche = { ...avant, date: '2026-12-05' };
  assert.equal(refusDeLaCourse({ par: 'athlete', avant: proche, apres: { ...proche, temps_cible: '5h00' }, aujourdhui: '2026-12-02', secondaires: [], autres: [] }), null);
  assert.equal(texteCourseModifiee({ le: '2026-12-02T10:00:00Z', par: 'athlete' }), 'modifiée par lui le 02/12');
  assert.equal(texteCourseModifiee({ le: '2026-12-03T10:00:00Z', par: 'coach' }), 'modifiée par toi le 03/12');
  assert.equal(texteCourseModifiee(null), '');
  // Sans `donnees` (un plan sans contenu lu), seule la base change.
  assert.equal(avecLaNouvelleCourse({ parametres: {} }, avant, { le: 'x', par: 'coach' }).donnees, null);
});
