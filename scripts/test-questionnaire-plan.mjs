#!/usr/bin/env node
/**
 * LE QUESTIONNAIRE D'ACHAT EN NEUF ÉCRANS (lot 2 du site des plans) : ce qui part au moteur, ce qui bloque chaque écran,
 * la santé qui ne sort jamais, l'aide du chrono, les refus ramenés à leur question, les quatre positions. Coureurs inventés,
 * sans réseau.
 *
 *   node --test scripts/test-questionnaire-plan.mjs
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const Q = await import(`${RACINE}lib/questionnairePlan.ts`);
const V = await import(`${RACINE}lib/planVendu.ts`);

const JOUR = '2026-12-18';
const coureur = () => {
  const e = {
    ...Q.ETAT_VIDE, prenom: 'Camille', email: 'camille@exemple.fr', courseNom: ' Trail des Lacs ', date: '2027-04-04', km: '18', dplus: '360',
    heures: '1', minutes: '45', blessure: 'non', coeur: 'non', mois: 3, intensite: 'parfois', mecanique: 'jamais', renfo: 'regulier', sl: 1,
    jours: ['mardi', 'jeudi', 'samedi', 'dimanche'], seances: 4, jourSl: 'dimanche', terrain: 'vallonne', cote: "3'30", tapis: 'non',
  };
  e.slCle = Q.cleDesPositions(e);
  return e;
};

test('un questionnaire complet passe les neuf écrans et ne porte que les réponses du moteur', () => {
  assert.equal(Q.premierEcranBloque(coureur(), JOUR), null);
  assert.deepEqual(Q.questionnaireDuMoteur(coureur()), {
    course_nom: 'Trail des Lacs', date_course: '2027-04-04', distance_km: 18, dplus_m: 360, temps_cible: '1h45',
    criteres: { intensite: 'parfois', mecanique: 'jamais', renfo: 'regulier' }, sl_position: 1, cote_min: 3.5, terrain_sl: 'vallonne', tapis: 'non',
    jours_disponibles: ['mardi', 'jeudi', 'samedi', 'dimanche'], freq_hebdo: 4, jour_sl: 'dimanche', duree_mois: 3,
  });
  assert.deepEqual(Q.TERRAINS.map((t) => t.cle), ['plat', 'vallonne', 'montagne']);
  const avec = Q.questionnaireDuMoteur({ ...coureur(), dmoins: '400', gpx: { montees: [{ dplus_m: 100 }] } });
  assert.equal(avec.dmoins_m, 400);
  assert.deepEqual(avec.gpx, { montees: [{ dplus_m: 100 }] });
});

test('la santé n’est ni gardée ni reprise', () => {
  const garde = Q.brouillonDe({ ...coureur(), blessure: 'oui', coeur: 'oui', medecin: true });
  for (const cle of ['blessure', 'coeur', 'medecin']) assert.ok(!(cle in garde), cle);
  const repris = Q.etatDuBrouillon({ ...garde, blessure: 'non', medecin: true });
  assert.equal(repris.blessure, '');
  assert.equal(repris.medecin, false);
  assert.equal(repris.courseNom, ' Trail des Lacs ');
  assert.equal(repris.sl, 1);
  assert.deepEqual(Q.etatDuBrouillon('x'), Q.ETAT_VIDE);
});

test('la santé : une blessure arrête l’achat, le cœur demande l’accord du médecin', () => {
  assert.equal(Q.blocage(3, { ...coureur(), blessure: 'oui' }, JOUR), Q.BLESSURE_REFUS);
  assert.equal(Q.blocage(3, { ...coureur(), coeur: 'oui' }, JOUR), Q.COEUR_ATTENTE);
  assert.equal(Q.blocage(3, { ...coureur(), coeur: 'oui', medecin: true }, JOUR), null);
});

test('la course : bornes (500 km), date passée, vitesse, sans condition d’expérience', () => {
  const long = { ...coureur(), km: '500', dplus: '20000', heures: '72', minutes: '0' };
  assert.equal(Q.blocage(2, long, JOUR), null);
  assert.match(Q.blocage(2, { ...long, km: '501' }, JOUR), /de 1 à 500 km/);
  assert.match(Q.blocage(2, { ...coureur(), date: '2026-04-04' }, JOUR), /déjà passée \(le 04\/04\/2026\)/);
  assert.match(Q.blocage(2, { ...coureur(), km: '100', dplus: '6000', heures: '1', minutes: '50' }, JOUR), /^Ton chrono \(1 h 50\) ne colle pas/);
  const tm = { ...coureur(), km: '45', dplus: '2000', heures: '6', minutes: '' };
  assert.equal(Q.blocage(2, tm, JOUR), null);
});

test('la sortie longue ne vaut que pour la course et la formule qui l’ont proposée', () => {
  assert.equal(Q.blocage(6, coureur(), JOUR), null);
  assert.match(Q.blocage(6, { ...coureur(), mois: 4 }, JOUR), /ta sortie longue de départ/);
});

test('la semaine : de 4 à 6 séances sur un trail long, jamais plus que les jours cochés', () => {
  assert.match(Q.blocage(7, { ...coureur(), km: '80', seances: 3 }, JOUR), /nombre de séances/);
  assert.match(Q.blocage(7, { ...coureur(), seances: 5 }, JOUR), /nombre de séances/);
  assert.match(Q.blocage(7, { ...coureur(), jourSl: 'lundi' }, JOUR), /jour de ta sortie longue/);
});

test('les formules selon le chrono et le début à rebours', () => {
  assert.deepEqual([1.9, 2, 4, 10, 10.1].map(Q.formulesDe), [[3, 4], [3, 4, 6], [4, 6], [4, 6], [6]]);
  const d = Q.debutFormule('2027-04-04', 3, JOUR);
  assert.equal(Q.dateFr(d.debut), '11/01/2027');
  assert.equal(d.entamee, false);
  assert.equal(Q.debutFormule('2027-04-04', 6, JOUR).entamee, true);
});

test('l’aide du chrono : les quatre allures (450), la course récente, le report dans les champs', () => {
  const e = { ...coureur() };
  assert.deepEqual(Q.quatreChronos(Q.kmEffort(e.km, e.dplus)).map(Q.hm), ['1 h 25', '1 h 39', '1 h 54', '2 h 14']);
  assert.equal(Q.NIVEAUX_CHRONO.length, 4);
  assert.match(Q.hm(Q.chronoDepuisReference({ ...e, refKm: '21', refDplus: '500', refHeures: '2', refMinutes: '5' })), /^1 h 4\d$/);
  assert.equal(Q.chronoDepuisReference({ ...e, refKm: '80', refDplus: '3000', refHeures: '10' }), null);
  assert.equal(Q.chronoDepuisReference(e), null);
  assert.deepEqual(Q.champsDuChrono(1.9), { heures: '1', minutes: '54' });
  assert.deepEqual(Q.champsDuChrono(1.9999), { heures: '2', minutes: '0' });
  const c = Q.champsDuChrono(Q.quatreChronos(Q.kmEffort(e.km, e.dplus))[1]);
  assert.equal(Q.hm(Q.dureeH(c.heures, c.minutes)), '1 h 39');
});

test('un refus du moteur ramène à sa question', () => {
  const attendu = { temps_cible: 2, duree_mois: 4, renfo: 5, sl_position: 6, freq_hebdo: 7, cote_min: 8, inconnu: 2 };
  for (const [champ, ecran] of Object.entries(attendu)) assert.equal(Q.ecranDuChamp(champ), ecran, champ);
});

test('les positions : une position vide est grisée, quatre vides ne sont pas une réponse', () => {
  const vide = { pct: 70, depart_min: null, sl_plus_longue_min: null };
  const pleine = { pct: 80, depart_min: 55, sl_plus_longue_min: 80 };
  assert.deepEqual(V.classerPositions(200, { positions: [vide, pleine, pleine, pleine] }).positions[0], { depart: null, plusLongue: null });
  assert.equal(V.classerPositions(200, { positions: [vide, vide, vide, vide] }).type, 'indisponible');
  assert.equal(V.classerPositions(422, { refus: [{ code: 'x', champ: 'duree_mois', message: 'm' }] }).type, 'refus');
  assert.equal(V.classerPositions(500, null).type, 'indisponible');
});

test('une course trop proche pour toute formule : l’écran de la formule dit que la course est trop proche, pas qu’une réponse manque', () => {
  const proche = { ...coureur(), date: '2027-01-09', mois: null };
  assert.equal(Q.blocage(4, proche, JOUR), Q.PLAN_TROP_PROCHE);
  assert.match(Q.blocage(4, { ...coureur(), mois: null }, JOUR), /Il manque ta réponse à « ta formule »/);
});

// JOUR : voir en tête ; les dates de course sont choisies par rapport à lui.
test('800 : un plan commencé se prend en route jusqu’au spécifique, seulement si aucune formule ne tient en entier', () => {
  const d = Q.debutFormule('2027-05-30', 4, '2027-03-02');
  assert.deepEqual([d.entamee, d.entree, Q.dateFr(d.lundiEntree)], [true, 5, '08/03/2027']);
  assert.equal(Q.formuleFermee('2027-05-30', 4, '2027-03-02', [4]), false);
  assert.equal(Q.formuleFermee('2027-05-30', 4, '2027-04-12', [4]), true);          // après le début du spécifique
  assert.equal(Q.formuleFermee('2027-05-30', 4, '2027-03-02', [3, 4]), true);       // le 3 mois tient en entier : lui d’abord
  assert.equal(Q.formuleFermee('2027-05-30', 3, '2027-03-02', [3, 4]), false);
});

test('800 : la sortie longue de la semaine d’entrée se lit avec les positions', () => {
  const p = { pct: 80, depart_min: 80, sl_plus_longue_min: 180, sl_entree_min: 95 };
  assert.deepEqual(V.classerPositions(200, { positions: [p, p, p, p] }).positions[0], { depart: 80, plusLongue: 180, entree: 95 });
});
