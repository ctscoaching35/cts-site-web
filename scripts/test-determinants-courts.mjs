import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(sp, ctx, next) { try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; } } });
const { determinantsCourts } = await import('../lib/app/determinantsCourts.ts');

const r = (o = {}) => ({
  course: { dplus_m: 350, dmoins_m: 292 },
  pentes: [{ categorie: 'montee_raide', pct: 0 }, { categorie: 'descente_raide', pct: 0 }],
  effort_jour_j: { plat: { zones: ['tempo'], libelle: 'Tempo' }, cote: { marche: false }, descente: 'La descente se gère au RPE.' },
  zones: { lignes: [{ zone: 'tempo', libelle: 'Tempo', fc: null, allure: { lente: '5:19', rapide: '5:01', unite: 'min/km', pct_vc: [0, 0] } }] },
  ...o,
});
test('les trois phrases validées par le coach (06/12/2026)', () => {
  assert.deepEqual(determinantsCourts(r()).map((d) => d.phrase), [
    'ton Tempo, 5:19 à 5:01 au km sur le plat',
    '350 m de D+, sans côte raide : garde ton effort, pas ton allure',
    '292 m de D-, sans pente raide : relâche et laisse rouler',
  ]);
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
