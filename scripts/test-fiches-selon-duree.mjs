/** « À lire avant ta course » suit la durée (coach, 22/12/2026). */
import test from 'node:test';
import assert from 'node:assert/strict';
const { fichesSelonLaDuree, dureeDesLignes } = await import(new URL('../lib/app/fichesSelonDuree.ts', import.meta.url).href);

const F = ['checklist', 'nutrition-avant-course', 'nutrition', 'ultra'].map((slug) => ({ slug, texte: slug === 'nutrition' ? 'Les glucides, sous quelle forme, et comment tenir sur un ultra.' : 'x' }));
const slugs = (d, ultra = false) => fichesSelonLaDuree(F, d, ultra).map((f) => f.slug);

test('sous 1 h 30 : la check-list seule ; à partir de 1 h 30 : la nutrition ; au-delà de 8 h : l’ultra', () => {
  assert.deepEqual(slugs(1.2), ['checklist']);
  assert.deepEqual(slugs(1.5), ['checklist', 'nutrition-avant-course', 'nutrition']);
  assert.deepEqual(slugs(11, true), ['checklist', 'nutrition-avant-course', 'nutrition', 'ultra']);
  assert.deepEqual(slugs(null), ['checklist', 'nutrition-avant-course', 'nutrition']);
});

test('hors ultra, le texte ne parle pas d’ultra', () => {
  assert.equal(fichesSelonLaDuree(F, 3, false)[2].texte, 'Les glucides, sous quelle forme.');
});

test('la durée se lit dans la ligne « Durée » d’une fiche écrite', () => {
  assert.equal(dureeDesLignes([['Durée estimée', '1 h 30']]), 1.5);
  assert.equal(dureeDesLignes([['Durée estimée', '45 min']]), 0.75);
  assert.equal(dureeDesLignes([['Glucides', '60 g']]), null);
});
