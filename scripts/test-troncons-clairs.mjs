/** Le tableau tronçon par tronçon ne s'affiche que s'il est clair, fiches déjà écrites comprises (747). */
import test from 'node:test';
import assert from 'node:assert/strict';
const { tableauClair } = await import(new URL('../lib/app/tronconsClairs.ts', import.meta.url).href);
const T = ['Km', 'Type', 'Long.', 'D+/D-', 'Pente moy.'];

test('une « montée » de 13,5 km à 1,1 % : pas de tableau', () => {
  assert.equal(tableauClair([T, ['0 - 13,5', 'Montée', '13,5 km', '+332 / -181', '+1,1 %'], ['13,5 - 16,9', 'Descente', '3,5 km', '+18 / -111', '-2,7 %']]), null);
});

test('des montées et descentes franches : le tableau reste ; le faux-plat n’est pas jugé', () => {
  const t = [T, ['0 - 5', 'Montée', '5 km', '+400 / -20', '+7,6 %'], ['5 - 7', 'Faux plat', '2 km', '+30 / -30', '0,0 %'], ['7 - 12', 'Descente', '5 km', '+10 / -390', '-7,6 %']];
  assert.equal(tableauClair(t), t);
});
