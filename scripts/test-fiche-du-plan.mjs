#!/usr/bin/env node
/**
 * LA FICHE DE COURSE D'UN PLAN ACHETÉ (18/12/2026) : ce que la page « Ton plan » ouvre ou crée. Un acheteur inventé,
 * sans réseau ni base.
 *
 *   node --test scripts/test-fiche-du-plan.mjs
 */
import assert from 'node:assert/strict';
import test from 'node:test';

const F = await import(new URL('../lib/app/ficheDuPlanPur.ts', import.meta.url).href);

const plan = (plus = {}) => ({
  course_date: '2027-05-30',
  intake: { course_nom: 'Trail fictif', date_course: '2027-05-30', distance_km: 23.5, dplus_m: 900, temps_cible: '2h45' },
  donnees: { course: { nom: 'Trail fictif' }, vendu: {} },
  ...plus,
});

test('la fiche se crée d’après ses réponses de l’achat, sans ressaisie', () => {
  assert.deepEqual(F.saisieDuPlan(plan()), { nom: 'Trail fictif', date: '2027-05-30', temps: '2h45', distance: '23.5', dplus: '900' });
});

test('sans nom dans ses réponses, celui de la course du plan ; un D+ nul reste dit', () => {
  const s = F.saisieDuPlan(plan({ intake: { distance_km: 10, dplus_m: 0, temps_cible: '1h00' } }));
  assert.equal(s.nom, 'Trail fictif');
  assert.equal(s.dplus, '0');
});

test('aucune fiche à la date de sa course : elle est à créer', () => {
  assert.equal(F.ficheDeLaCourse([], 'Trail fictif'), null);
});

test('une fiche à cette date, même sous un autre nom : c’est elle, pas de doublon', () => {
  assert.equal(F.ficheDeLaCourse([{ id: 'a', nom: 'Ma course de mai', strategie: null, maj_le: null }], 'Trail fictif'), 'a');
});

test('plusieurs fiches à cette date : celle dont le plan suit la stratégie (707), la dernière touchée', () => {
  const fiches = [
    { id: 'a', nom: 'Trail fictif', strategie: null, maj_le: '2027-03-03T10:00:00Z' },
    { id: 'b', nom: 'Autre', strategie: { cartes: 1 }, maj_le: '2027-03-01T10:00:00Z' },
    { id: 'c', nom: 'Autre', strategie: { cartes: 2 }, maj_le: '2027-03-02T10:00:00Z' },
  ];
  assert.equal(F.ficheDeLaCourse(fiches, 'Trail fictif'), 'c');
});

test('plusieurs fiches sans stratégie : celle au nom de la course, sinon la dernière touchée', () => {
  const fiches = [
    { id: 'a', nom: 'Autre', strategie: null, maj_le: '2027-03-03T10:00:00Z' },
    { id: 'b', nom: ' trail FICTIF', strategie: null, maj_le: '2027-03-01T10:00:00Z' },
  ];
  assert.equal(F.ficheDeLaCourse(fiches, 'Trail fictif'), 'b');
  assert.equal(F.ficheDeLaCourse(fiches, 'Un autre nom'), 'a');
});

test('l’accès se montre tant que la préparation court : ni arrêtée, ni passée', () => {
  assert.equal(F.ficheDuPlanOuverte(plan(), '2027-05-30'), true);
  assert.equal(F.ficheDuPlanOuverte(plan(), '2027-05-31'), false);
  assert.equal(F.ficheDuPlanOuverte(plan({ donnees: { course: { nom: 'Trail fictif' }, vendu: { arretee_le: '2027-02-01' } } }), '2027-03-01'), false);
});
