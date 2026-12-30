// Un test corrigé le jour même remplace dans Nolio la valeur que le site y avait écrite (30/12/2026).
import assert from 'node:assert/strict';
import test from 'node:test';

const { ecritureDuRepere, DESCRIPTION_REPERE } = await import('../lib/app/reperesLus.ts');
const egal = (a, b) => Math.abs(a - b) < 1;
const nolio = (plus) => ({ id: 'mtr_1', date_start: '2026-12-30', value: 247, description: DESCRIPTION_REPERE, ...plus });
const quoi = (derniere) => ecritureDuRepere(derniere, 209, '2026-12-30', egal);

test('la valeur du jour écrite par le site se corrige', () => assert.equal(quoi(nolio()), 'corriger'));
test('rien dans Nolio, ou une valeur plus ancienne : ajoutée', () => {
  assert.equal(quoi(undefined), 'ajouter');
  assert.equal(quoi(nolio({ date_start: '2026-12-01', description: null })), 'ajouter');
});
test('une valeur d’une autre main le même jour, ou plus récente, reste', () => {
  assert.equal(quoi(nolio({ description: null })), null);
  assert.equal(quoi(nolio({ description: 'Test au stade' })), null);
  assert.equal(quoi(nolio({ date_start: '2026-12-31' })), null);
});
test('la même valeur : rien', () => assert.equal(quoi(nolio({ value: 209 })), null));
