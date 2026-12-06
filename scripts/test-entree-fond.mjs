import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({
  resolve(specifier, context, nextResolve) {
    try { return nextResolve(specifier, context); } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const { entreeDe } = await import('../lib/app/entree.ts');

const base = { athleteId: 'a', nolio: true, accord: true, programmation: 'auto', objectif: null, aujourdhui: '2026-12-06' };
test('« Son entrée » : plus d’étape « week-end dans Nolio »', () => {
  assert.ok(!entreeDe(base).etapes.some((e) => e.cle === 'dimanches'));
});
test('une saison de fond en cours tient lieu d’objectif et de départ, la carte est complète', () => {
  const e = entreeDe({ ...base, fond: true });
  assert.equal(e.complete, true);
  assert.equal(e.etapes.find((x) => x.cle === 'objectif').titre, 'Saison de fond en cours');
});
test('sans saison ni objectif : objectif et départ restent à faire', () => {
  const e = entreeDe(base);
  assert.equal(e.complete, false);
});
