// Les consignes « Comment t'en servir » gardées avec la stratégie (09/12/2026).
//   node --test scripts/test-consignes-strategie.mjs
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(sp, ctx, next) { try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; } } });
const { lireStrategie } = await import('../lib/app/strategiePure.ts');
const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const cartes = ['Glucides', 'Boisson', 'Sodium', 'Caféine'].map((n) => ({ valeur: `${n} 1`, sous: '' }));
const base = { entrees: { heures: '6', minutes: '30' }, cartes };

test('les consignes se lisent : texte seul, bornées, le gras en ** gardé', () => {
  const s = lireStrategie({ ...base, consignes: [
    { titre: 'Glucides', points: ['**50 à 60 g par heure**, dans la fourchette', '<script>x</script>Dès la première heure'] },
    { titre: '', points: ['sans titre'] }, { titre: 'Vide', points: [] },
  ] });
  assert.deepEqual(s.consignes, [{ titre: 'Glucides', points: ['**50 à 60 g par heure**, dans la fourchette', 'xDès la première heure'] }]);
  assert.equal(lireStrategie({ ...base, consignes: Array(9).fill({ titre: 'A', points: Array(20).fill('x') }) }).consignes.length, 4);
  assert.equal(lireStrategie({ ...base, consignes: [{ titre: 'A', points: Array(20).fill('x') }] }).consignes[0].points.length, 8);
});

test('une stratégie sans consignes reste valable (celles gardées avant)', () => {
  const s = lireStrategie(base);
  assert.ok(s && !('consignes' in s));
});

test('le calculateur envoie ses consignes, et les fiches les montrent sous un volet', () => {
  assert.match(lire('public/calculateur-nutrition.html'), /consignes: consignes \}/);
  assert.match(lire('components/app/StrategieCourse.tsx'), /<ConsignesStrategie consignes=\{strategie\.consignes\}/);
  assert.match(lire('components/app/courses/DossierCourse.tsx'), /<ConsignesStrategie consignes=\{strategie\.consignes\}/);
  assert.match(lire('components/app/ConsignesStrategie.tsx'), /Comment t’en servir/);
});
