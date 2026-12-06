import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(sp, ctx, next) { try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; } } });
const { determinantsCourts } = await import('../lib/app/determinantsCourts.ts');

const r = (o = {}) => ({
  course: { dplus_m: 350, dmoins_m: 292 },
  pentes: [{ categorie: 'montee_raide', pct: 0 }, { categorie: 'descente_raide', pct: 0 }],
  effort_jour_j: { plat: { zones: ['tempo'], libelle: 'Tempo' }, cote: { zones: ['tempo', 'seuil2'], marche: false }, descente: 'La descente se gère au RPE.' },
  zones: { lignes: [
    { zone: 'tempo', libelle: 'Tempo', fc: { bas: 157, haut: 165 }, allure: { lente: '5:19', rapide: '5:01', unite: 'min/km', pct_vc: [0, 0] } },
    { zone: 'seuil2', libelle: 'Seuil 2', fc: { bas: 165, haut: 170 }, allure: { lente: '5:01', rapide: '4:33', unite: 'min/km', pct_vc: [0, 0] } }] },
  ...o,
});
test('les bornes de FC (coach, 07/12/2026) : le Tempo, la côte jusqu’au seuil 2, la descente au RPE', () => {
  assert.deepEqual(determinantsCourts(r()).map((d) => d.phrase), [
    'ton Tempo, FC 157 à 165, même en terrain vallonné',
    '350 m de D+, sans côte raide : vise FC 157 à 170, tu peux toucher ton seuil 2 sans le dépasser longtemps. Si la FC s’emballe, marche',
    '292 m de D-, sans pente raide : relâche, laisse rouler, contrôle au RPE plutôt qu’à la FC',
  ]);
});
test('côte raide : marcher est plus économique ; descente raide : jamais de marche, le RPE', () => {
  const x = determinantsCourts(r({ pentes: [{ categorie: 'montee_raide', pct: 5 }, { categorie: 'descente_raide', pct: 4 }] }));
  assert.match(x[1].phrase, /marche : en côte raide, marcher est souvent plus économique que courir/);
  assert.equal(x[2].phrase, '292 m de D-, dont 4 % en pente raide : contrôle-les au RPE, pas à la FC');
  assert.ok(!/marche/.test(x[2].phrase), 'aucune marche conseillée en descente');
});
test('sans tests (pas de FC) : l’allure, et « garde ton effort » en montée', () => {
  const x = determinantsCourts(r({ zones: null }));
  assert.equal(x[0].phrase, 'ton Tempo sur le plat');
  assert.match(x[1].phrase, /garde ton effort, pas ton allure/);
});
test('jamais « 0 % », sans allure on garde le nom de la zone, sans trace on ne dit pas « sans raide »', () => {
  const sans = determinantsCourts(r({ zones: null, pentes: null }));
  assert.equal(sans[0].phrase, 'ton Tempo sur le plat');
  assert.ok(!sans.some((d) => /sans (côte|pente) raide/.test(d.phrase)));
  assert.ok(!determinantsCourts(r()).some((d) => /0 ?%/.test(d.phrase)));
});
test('une pente raide se dit avec son chiffre ; au plus trois lignes', () => {
  const x = determinantsCourts(r({ pentes: [{ categorie: 'montee_raide', pct: 12 }] }));
  assert.match(x[1].phrase, /dont 12 % en côte raide/);
  assert.ok(x.length <= 3);
});
