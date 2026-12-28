#!/usr/bin/env node
/**
 * GÉNÉRER ET GARDER LE PLAN D'UN COACHING : l'accès du seul coach de l'objectif, le questionnaire préparé, le plan gardé sur la ligne de l'objectif
 * (drapeau, schéma, statut, paramètres retirés), regénéré avant l'envoi, refusé après ; rien n'est envoyé à Nolio. Moteur, base et Nolio fictifs.
 *
 *   node --test scripts/test-plan-coaching-generer.mjs
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-envoi-vendu.mjs`).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (['./supabase', './nolio', './ecriture', './rangement', './reperes'].includes(specifier)) return { url: MONDE, shortCircuit: true };
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try { return nextResolve(specifier, context); } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const M = await import(MONDE);
const C = await import(`${RACINE}lib/app/planCoaching.ts`);

const AUJOURDHUI = '2026-12-21';
const PROFIL = { critere_intensite: 'parfois', critere_denivele: 'regulier', cote_min: '6', tapis: 'non', jours_disponibles: ['mardi', 'jeudi', 'samedi', 'dimanche'], jour_sl: 'dimanche', freq_hebdo: '4' };
const SAISIE = { terrain_sl: 'vallonne', date_debut: '2027-01-11', sl_actuelle_min: 100 };
const objectif = (suite = {}) => ({ id: 'p1', compte_id: 'compte_coach', course_nom: 'Trail inventé', course_date: '2027-04-18', debut_plan: '2027-01-04', schema: 1, nolio_statut: 'actif',
  nolio_athlete_id: null, demarre_le: null, version_moteur: '9.9', parametres: { fond: false, quoi: 'ancien' }, donnees: { schema: 1, course: { nom: 'Trail inventé' } },
  intake: { course_nom: 'Trail inventé', date_course: '2027-04-18', distance_km: '35', dplus_m: '1500', temps_cible: '5h30' }, ...suite });
const monde = (plans = [objectif()], suite = {}) => M.nouveauMonde({ plans, coaching: [{ plan_id: 'p1', athlete_id: 'a1', coach_id: 'coach1' }],
  athletes_coaches: [{ id: 'a1', profil: PROFIL, nolio_athlete_id: 'usr_a' }], ...suite });
const PLAN = { coaching: true, date_debut: '2027-01-11', course: { nom: 'Trail inventé', date: '2027-04-18' }, semaines: [{ numero: 3 }, { numero: 4 }], sl_actuelle_min: 100, sl_minimale_min: 100, nombre_de_semaines: 14 };

function moteur(handlers) {
  const appels = [];
  const avant = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const route = String(url).replace(/^.*?(\/v1\/)/, '/v1/');
    appels.push({ route, corps: JSON.parse(init.body) });
    const h = handlers[route] ?? { statut: 404, corps: null };
    return { status: h.statut, json: async () => h.corps };
  };
  return { appels, rendre: () => { globalThis.fetch = avant; } };
}
const OK = { '/v1/plan-coaching': { statut: 200, corps: { plan: PLAN, version_moteur: '10.3' } }, '/v1/plan-coaching/sl-minimale': { statut: 200, corps: { sl_minimale_min: 100, version_moteur: '10.3' } } };

test('seul le coach de l’objectif y accède : un autre coach, personne, un objectif sans lien', async () => {
  monde();
  for (const coachId of ['coach2', null, '']) {
    assert.deepEqual(await C.genererLePlanDeCoaching({ coachId, planId: 'p1', saisie: SAISIE, aujourdhui: AUJOURDHUI }), { ok: false, message: 'Réservé au coach de cet objectif.' });
    assert.equal((await C.preparerLePlanDeCoaching({ coachId, planId: 'p1' })).ok, false);
  }
  assert.equal((await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'inconnu', saisie: SAISIE })).ok, false);
});

test('préparer : le questionnaire prérempli, ce qui manque, la SL minimale (calculée seulement quand le moteur le peut)', async () => {
  monde();
  const mt = moteur(OK);
  try {
    const sans = await C.preparerLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: {}, aujourdhui: AUJOURDHUI });
    assert.deepEqual(sans.manquants.map((m) => m.champ), ['terrain_sl', 'sl_actuelle_min', 'date_debut']);
    assert.equal(sans.sl_minimale, null);
    assert.equal(mt.appels.length, 0);
    assert.equal(sans.etat.etat, 'aucun');
    assert.equal(sans.questionnaire.course_nom, 'Trail inventé');
    const avec = await C.preparerLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: { terrain_sl: 'plat', date_debut: '2027-01-11' }, aujourdhui: AUJOURDHUI });
    assert.deepEqual(avec.sl_minimale, { minutes: 100, version: '10.3' });
    assert.deepEqual(avec.manquants.map((m) => m.champ), ['sl_actuelle_min']);
    assert.equal(mt.appels.length, 1);
    assert.equal(mt.appels[0].route, '/v1/plan-coaching/sl-minimale');
    assert.ok(!('sl_actuelle_min' in mt.appels[0].corps.questionnaire));
    assert.equal(mt.appels[0].corps.date_ecriture, AUJOURDHUI);
  } finally { mt.rendre(); }
});

test('générer : le plan est gardé dans plans_coaching ; la ligne de l’objectif (lue par l’app du coaché) ne bouge pas ; rien envoyé à Nolio', async () => {
  const m = monde();
  const avant = JSON.stringify(m.tables.plans);
  const mt = moteur(OK);
  try {
    const r = await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: SAISIE, aujourdhui: AUJOURDHUI });
    assert.deepEqual(r, { ok: true, regenere: false, date_debut: '2027-01-11', semaines: 2, sl_actuelle_min: 100, sl_minimale_min: 100, version: '10.3' });
    const q = mt.appels[0].corps.questionnaire;
    assert.equal(mt.appels[0].route, '/v1/plan-coaching');
    assert.ok(!('sl_position' in q) && !('duree_mois' in q));
    assert.equal(q.sl_actuelle_min, 100);
  } finally { mt.rendre(); }
  // La ligne `plans` : octet pour octet la même (schema, parametres, donnees, nolio_statut, debut_plan, version_moteur).
  assert.equal(JSON.stringify(m.tables.plans), avant);
  const l = m.tables.plans[0];
  assert.equal(l.schema, 1);
  assert.deepEqual(l.parametres, { fond: false, quoi: 'ancien' });
  assert.equal(l.nolio_statut, 'actif');
  assert.equal(m.tables.plans_coaching.length, 1);
  const g = m.tables.plans_coaching[0];
  assert.equal(g.plan_id, 'p1');
  assert.equal(g.donnees.coaching, true);
  assert.equal(g.donnees.genere_le, AUJOURDHUI);
  assert.equal(g.donnees.version_moteur, '10.3');
  assert.deepEqual(g.donnees.saisie, SAISIE);
  assert.equal(m.appels.length, 0);
  assert.equal(m.tables.nolio_envois.length, 0);
});

test('le plan choisi (796) part à la SL minimale et à la génération, reste gardé avec le brouillon ; devenu impossible, il est retiré', async () => {
  const semaines = [{ bloc: 'developpement', type: 'assimilation' }, { bloc: 'affutage', type: 'affutage' }];
  const plans = [{ mois: 4, defaut: true, choisi: false, semaines }, { mois: 6, defaut: false, choisi: true, semaines }];
  const m = monde();
  const mt = moteur({ ...OK, '/v1/plan-coaching/sl-minimale': { statut: 200, corps: { sl_minimale_min: 100, plans, version_moteur: '10.7' } } });
  try {
    const f = await C.preparerLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: { ...SAISIE, duree_mois: 6 }, aujourdhui: AUJOURDHUI });
    assert.deepEqual(f.sl_minimale.plans, plans);
    assert.ok(!('formule_retiree' in f));
    await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: { ...SAISIE, duree_mois: 6 }, aujourdhui: AUJOURDHUI });
    assert.deepEqual(mt.appels.map((a) => [a.route, a.corps.questionnaire.duree_mois]), [['/v1/plan-coaching/sl-minimale', 6], ['/v1/plan-coaching', 6]]);
  } finally { mt.rendre(); }
  const g = m.tables.plans_coaching[0].donnees;
  assert.equal(g.saisie.duree_mois, 6);
  assert.equal(g.questionnaire.duree_mois, 6);
  // Le moteur refuse le choix à ce départ : la même demande repart sans lui, et l'écran le sait.
  monde();
  const appels = [];
  const avant = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const q = JSON.parse(init.body).questionnaire;
    appels.push(q.duree_mois ?? null);
    return q.duree_mois ? { status: 422, json: async () => ({ refus: [{ code: 'formule_non_possible', champ: 'duree_mois', message: 'x' }] }) }
      : { status: 200, json: async () => ({ sl_minimale_min: 90, plans: [plans[1]], version_moteur: '10.7' }) };
  };
  try {
    const f = await C.preparerLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: { ...SAISIE, duree_mois: 4 }, aujourdhui: AUJOURDHUI });
    assert.deepEqual(appels, [4, null]);
    assert.equal(f.formule_retiree, 4);
    assert.deepEqual(f.refus, []);
    assert.equal(f.sl_minimale.minutes, 90);
    assert.ok(!('duree_mois' in f.questionnaire));
  } finally { globalThis.fetch = avant; }
});

test('regénérer avant l’envoi remplace le brouillon (une seule ligne), la ligne de l’objectif ne bouge pas ; l’état dit « brouillon »', async () => {
  const m = monde();
  const avant = JSON.stringify(m.tables.plans);
  const mt = moteur({ ...OK, '/v1/plan-coaching': { statut: 200, corps: { plan: { ...PLAN, date_debut: '2027-01-12', semaines: [{ numero: 3 }] }, version_moteur: '10.4' } } });
  try {
    await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: SAISIE, aujourdhui: AUJOURDHUI });
    const f = await C.preparerLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: {}, aujourdhui: AUJOURDHUI });
    assert.equal(f.etat.etat, 'brouillon');
    assert.deepEqual(f.etat.saisie, SAISIE);
    const r = await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: { ...SAISIE, sl_actuelle_min: 110 }, aujourdhui: '2026-12-22' });
    assert.equal(r.regenere, true);
    assert.equal(r.semaines, 1);
  } finally { mt.rendre(); }
  assert.equal(m.tables.plans_coaching.length, 1);
  const g = m.tables.plans_coaching[0].donnees;
  assert.equal(g.version_moteur, '10.4');
  assert.equal(g.saisie.sl_actuelle_min, 110);
  assert.equal(JSON.stringify(m.tables.plans), avant);
});

test('après l’envoi (noté, en cours, ou une pose seule) : refus, jamais écrasé', async () => {
  for (const [envoi, tables] of [
    [{ etat: 'fait' }, {}],
    [{ etat: 'en_cours' }, {}],
    [undefined, { nolio_envois: [{ plan_id: 'p1', semaine: 'vendu:S3', seances: [] }] }],
    [undefined, { nolio_envois: [{ plan_id: 'p1', semaine: 'vendu:verrou', seances: [] }] }],
  ]) {
    const m = monde([objectif()], { plans_coaching: [{ plan_id: 'p1', donnees: { ...PLAN, ...(envoi ? { envoi } : {}) } }], ...tables });
    const avant = JSON.stringify([m.tables.plans, m.tables.plans_coaching]);
    const mt = moteur(OK);
    try {
      const r = await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: SAISIE, aujourdhui: AUJOURDHUI });
      assert.equal(r.ok, false);
      assert.match(r.message, /déjà parti dans Nolio/);
      assert.equal(mt.appels.length, 0);
    } finally { mt.rendre(); }
    assert.equal(JSON.stringify([m.tables.plans, m.tables.plans_coaching]), avant);
  }
});

test('l’état d’un objectif sans plan de coaching est « aucun » ; avec un plan sans envoi « brouillon » ; envoyé « envoye »', async () => {
  const l = (d) => ({ plan: objectif(), athleteId: 'a1', profil: PROFIL, nolioAthlete: null, d });
  monde();
  assert.deepEqual(await C.etatDuPlanDeCoaching(l()), { etat: 'aucun' });
  monde([objectif()], { plans_coaching: [{ plan_id: 'p1', donnees: { ...PLAN, genere_le: AUJOURDHUI } }] });
  assert.equal((await C.etatDuPlanDeCoaching(l())).etat, 'brouillon');
  monde([objectif()], { plans_coaching: [{ plan_id: 'p1', donnees: { ...PLAN, envoi: { etat: 'fait' } } }] });
  assert.deepEqual(await C.etatDuPlanDeCoaching(l()), { etat: 'envoye', envoi: 'fait' });
});

test('un objectif déjà lancé par l’ancienne écriture (demarre_le) peut recevoir un plan de coaching, sans que sa ligne bouge', async () => {
  const m = monde([objectif({ demarre_le: '2026-12-01T10:00:00Z' })]);
  const avant = JSON.stringify(m.tables.plans);
  const mt = moteur(OK);
  try {
    const r = await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: SAISIE, aujourdhui: AUJOURDHUI });
    assert.equal(r.ok, true);
    assert.equal(mt.appels.length, 1);
  } finally { mt.rendre(); }
  assert.equal(JSON.stringify(m.tables.plans), avant);
});

test('un champ manquant : le message nomme les champs, le moteur n’est pas appelé, la ligne ne bouge pas', async () => {
  const m = monde();
  const avant = JSON.stringify(m.tables.plans);
  const mt = moteur(OK);
  try {
    const r = await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: { sl_actuelle_min: 100 }, aujourdhui: AUJOURDHUI });
    assert.equal(r.ok, false);
    assert.match(r.message, /le terrain des sorties longues, le jour de départ/);
    assert.deepEqual(r.refus.map((x) => x.champ), ['terrain_sl', 'date_debut']);
    assert.equal(mt.appels.length, 0);
  } finally { mt.rendre(); }
  assert.equal(JSON.stringify(m.tables.plans), avant);
});

test('un refus du moteur (SL sous la minimale) : rendu en clair, la ligne ne bouge pas', async () => {
  const m = monde();
  const avant = JSON.stringify(m.tables.plans);
  const mt = moteur({ '/v1/plan-coaching': { statut: 422, corps: { refus: [{ code: 'sl_sous_la_minimale', champ: 'sl_actuelle_min', message: 'Pour que le plan se construise, sa sortie longue de départ doit faire au moins 1 h 40 : pars de celle-ci ou plus haut.' }] } } });
  try {
    const r = await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: { ...SAISIE, sl_actuelle_min: 60 }, aujourdhui: AUJOURDHUI });
    assert.equal(r.ok, false);
    assert.match(r.message, /au moins 1 h 40/);
    assert.equal(r.refus[0].code, 'sl_sous_la_minimale');
  } finally { mt.rendre(); }
  assert.equal(JSON.stringify(m.tables.plans), avant);
});

test('la trace de l’objectif part au moteur sans rien demander au coach ; sans trace, ou sans dénivelé lisible, le questionnaire n’en porte pas', async () => {
  const TRACE = { montees: [{ dplus_m: 420 }, { dplus_m: 310 }], dplus_par_pente: { vallonne: 200, cote_moderee: 330, cote_raide: 200 } };
  const base = objectif();
  assert.equal('gpx' in C.courseDeLObjectif(base), false);
  assert.deepEqual(C.courseDeLObjectif({ ...base, parametres: { champs: { gpx: TRACE } } }).gpx, TRACE);
  // Après une génération, la ligne garde ses paramètres : la trace se relit au même endroit.
  assert.deepEqual(C.courseDeLObjectif({ ...base, parametres: { champs: { gpx: TRACE } } }).gpx, TRACE);
  // Une trace illisible ou sans dénivelé ne part pas : le moteur la refuserait, alors qu'elle est facultative.
  assert.equal('gpx' in C.courseDeLObjectif({ ...base, parametres: { champs: { gpx: { montees: 'x' } } } }), false);
  assert.equal('gpx' in C.courseDeLObjectif({ ...base, parametres: { champs: { gpx: { montees: [], dplus_par_pente: { vallonne: 0, cote_moderee: 0, cote_raide: 0 } } } } }), false);
  // De bout en bout : le questionnaire envoyé au moteur porte la trace, pour la SL minimale comme pour le plan.
  monde([objectif({ parametres: { fond: false, champs: { gpx: TRACE } } })]);
  const m = moteur(OK);
  try {
    const f = await C.preparerLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: SAISIE, aujourdhui: AUJOURDHUI });
    assert.deepEqual(f.questionnaire.gpx, TRACE);
    const r = await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: SAISIE, aujourdhui: AUJOURDHUI });
    assert.equal(r.ok, true);
    assert.ok(m.appels.length >= 2);
    for (const a of m.appels) assert.deepEqual(a.corps.questionnaire.gpx, TRACE, a.route);
  } finally { m.rendre(); }
  monde();
  const sans = moteur(OK);
  try {
    await C.genererLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', saisie: SAISIE, aujourdhui: AUJOURDHUI });
    assert.equal('gpx' in sans.appels[0].corps.questionnaire, false);
  } finally { sans.rendre(); }
});
