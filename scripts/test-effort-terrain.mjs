import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(sp, ctx, next) { try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; } } });
const { terrainDuJourJ, TEXTE_DESCENTE } = await import('../lib/app/effortTerrain.ts');

const r = (o = {}) => ({
  course: { dplus_m: 350, dmoins_m: 292 },
  pentes: [{ categorie: 'montee_raide', pct: 0 }, { categorie: 'descente_raide', pct: 0 }],
  effort_jour_j: { plat: { zones: ['tempo'], libelle: 'Tempo' }, cote: { zones: ['tempo', 'seuil2'], marche: false }, descente: 'La descente se gère au RPE.' },
  zones: { lignes: [
    { zone: 'tempo', libelle: 'Tempo', fc: { bas: 157, haut: 165 }, allure: { lente: '5:19', rapide: '5:01', unite: 'min/km', pct_vc: [0, 0] } },
    { zone: 'seuil2', libelle: 'Seuil 2', fc: { bas: 165, haut: 170 }, allure: { lente: '5:01', rapide: '4:33', unite: 'min/km', pct_vc: [0, 0] } }] },
  ...o,
});
test('le terrain de la course : le chiffre de la côte et de la descente, la marche en montée avec ses repères de FC', () => {
  const x = terrainDuJourJ(r());
  assert.equal(x.cote, '350 m de D+, sans côte raide');
  assert.equal(x.descente, '292 m de D-, sans pente raide');
  assert.equal(x.marche, 'Si la FC s’emballe, marche.');
});
test('côte raide : marcher est plus économique ; descente raide : son chiffre', () => {
  const x = terrainDuJourJ(r({ pentes: [{ categorie: 'montee_raide', pct: 5 }, { categorie: 'descente_raide', pct: 4 }] }));
  assert.match(x.cote, /dont 5 % en côte raide/);
  assert.match(x.marche, /en côte raide, marcher est souvent plus économique que courir/);
  assert.equal(x.descente, '292 m de D-, dont 4 % en pente raide');
});
test('la descente : le RPE, l’effort excentrique et la technique, jamais de marche (coach, 15/12/2026)', () => {
  assert.match(TEXTE_DESCENTE, /RPE/);
  assert.match(TEXTE_DESCENTE, /excentrique des quadriceps/);
  assert.match(TEXTE_DESCENTE, /technique/);
  assert.ok(!/march/.test(TEXTE_DESCENTE));
});
test('sans tests (pas de FC) : pas de marche ; jamais « 0 % » ; sans trace, pas de « sans raide » ; sans D-, pas de ligne', () => {
  assert.equal(terrainDuJourJ(r({ zones: null })).marche, null);
  const sans = terrainDuJourJ(r({ pentes: null }));
  assert.ok(!/sans (côte|pente) raide/.test(`${sans.cote} ${sans.descente}`));
  assert.ok(!/0 ?%/.test(`${terrainDuJourJ(r()).cote} ${terrainDuJourJ(r()).descente}`));
  assert.equal(terrainDuJourJ(r({ course: { dplus_m: 0, dmoins_m: 0 } })).descente, null);
});
