#!/usr/bin/env node
/**
 * LA CARTE « TON PLAN » DE L'ACCUEIL (19/12/2026) : quand elle se montre à l'acheteur, et ce qu'elle dit. Un acheteur
 * inventé, sans réseau ni base.
 *
 *   node --test scripts/test-carte-ton-plan.mjs
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(specifier.startsWith('@/') ? pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href : specifier, context);
  },
});
const { carteTonPlan } = await import(`${RACINE}lib/app/carteTonPlanPur.ts`);

// Un plan de 12 semaines, du lundi 8 mars au dimanche 30 mai 2027.
const plan = (vendu = {}, plus = {}) => ({
  id: 'p1', course_date: '2027-05-30',
  donnees: { course: { nom: 'Trail fictif', date: '2027-05-30', date_debut_plan: '2027-03-08' }, vendu },
  ...plus,
});
const VUE = { debut: '2027-03-08', semaines: 12 };

test('sans plan acheté, rien : l’accueil de qui n’a pas acheté ne change pas', () => {
  assert.equal(carteTonPlan(null, '2027-01-10', null, null), null);
});

test('avant le début : le nom de la course et le jour où la préparation commence', () => {
  assert.deepEqual(carteTonPlan(plan(), '2027-01-10', null, VUE), { nom: 'Trail fictif', ligne: 'Début le lundi 8 mars' });
  assert.deepEqual(carteTonPlan(plan(), '2027-03-07', null, VUE), { nom: 'Trail fictif', ligne: 'Début le lundi 8 mars' });
});

test('la préparation commencée : la semaine en cours, sur le nombre de semaines de sa page', () => {
  assert.equal(carteTonPlan(plan(), '2027-03-08', null, VUE).ligne, 'Semaine 1 sur 12');
  assert.equal(carteTonPlan(plan(), '2027-03-14', null, VUE).ligne, 'Semaine 1 sur 12');
  assert.equal(carteTonPlan(plan(), '2027-03-15', null, VUE).ligne, 'Semaine 2 sur 12');
});

test('le jour de la course, la carte est encore là, à la dernière semaine ; le lendemain, plus rien', () => {
  assert.equal(carteTonPlan(plan(), '2027-05-30', null, VUE).ligne, 'Semaine 12 sur 12');
  assert.equal(carteTonPlan(plan(), '2027-05-31', null, VUE), null);
});

test('une préparation arrêtée : rien', () => {
  assert.equal(carteTonPlan(plan({ arretee_le: '2027-02-01' }), '2027-02-10', null, VUE), null);
});

test('le rappel « Vérifie tes réponses » parle déjà de ce plan : pas de seconde carte ; d’un autre plan, les deux', () => {
  assert.equal(carteTonPlan(plan(), '2027-03-02', 'p1', VUE), null);
  assert.equal(carteTonPlan(plan(), '2027-03-02', 'p2', VUE).ligne, 'Début le lundi 8 mars');
});

test('sa page « Ton plan » ne se lit pas : le début gardé à l’achat, la semaine sans total', () => {
  assert.equal(carteTonPlan(plan(), '2027-01-10', null, null).ligne, 'Début le lundi 8 mars');
  assert.equal(carteTonPlan(plan(), '2027-03-22', null, null).ligne, 'Semaine 3');
});

test('au moindre doute (ni nom, ni début lisible), rien', () => {
  assert.equal(carteTonPlan(plan({}, { donnees: { course: { nom: ' ', date_debut_plan: '2027-03-08' }, vendu: {} } }), '2027-01-10', null, VUE), null);
  assert.equal(carteTonPlan(plan({}, { donnees: { course: { nom: 'Trail fictif' }, vendu: {} } }), '2027-01-10', null, null), null);
});

test('un début le 1er du mois se dit « 1er »', () => {
  assert.equal(carteTonPlan(plan(), '2027-01-10', null, { debut: '2027-03-01', semaines: 13 }).ligne, 'Début le lundi 1er mars');
});

test('rien qui invite à échanger avec le coach, ni adaptation, dans ce que dit la carte', () => {
  for (const jour of ['2027-01-10', '2027-04-10', '2027-05-30']) {
    const c = carteTonPlan(plan(), jour, null, VUE);
    assert.doesNotMatch(`${c.nom} ${c.ligne}`, /coach|adapt|écris|contact/i);
  }
});
