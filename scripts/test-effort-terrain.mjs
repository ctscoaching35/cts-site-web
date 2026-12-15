import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(sp, ctx, next) { try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; } } });
const { terrainDuJourJ, TEXTE_DESCENTE } = await import('../lib/app/effortTerrain.ts');

const r = (o = {}) => ({
  course: { dplus_m: 350, dmoins_m: 292 },
  pentes: [{ categorie: 'montee_raide', pct: 0 }, { categorie: 'descente_raide', pct: 0 }],
  effort_jour_j: { duree_h: 2.25, plat: { zones: ['tempo'], libelle: 'Tempo' }, cote: { zones: ['tempo', 'seuil2'], marche: false }, descente: 'La descente se gère au RPE.' },
  zones: { lignes: [
    { zone: 'tempo', libelle: 'Tempo', fc: { bas: 157, haut: 165 }, allure: { lente: '5:19', rapide: '5:01', unite: 'min/km', pct_vc: [0, 0] } },
    { zone: 'seuil2', libelle: 'Seuil 2', fc: { bas: 165, haut: 170 }, allure: { lente: '5:01', rapide: '4:33', unite: 'min/km', pct_vc: [0, 0] } }] },
  ...o,
});
test('le terrain de la course : le chiffre de la côte et de la descente ; la marche seulement avec une côte raide', () => {
  const x = terrainDuJourJ(r());
  assert.equal(x.cote, '350 m de D+, sans côte raide');
  assert.equal(x.descente, '292 m de D-, sans pente raide');
  assert.equal(x.marche, null);
});
test('côte raide : on marche à la pente, pas à la FC (coach, 15/12/2026) ; en ultra, dès les premières côtes raides', () => {
  const raide = { pentes: [{ categorie: 'montee_raide', pct: 5 }, { categorie: 'descente_raide', pct: 4 }] };
  const x = terrainDuJourJ(r(raide));
  assert.match(x.cote, /dont 5 % en côte raide/);
  assert.match(x.marche, /au-delà de 15 à 20 %\), marche/);
  assert.ok(!/FC/.test(x.marche), 'la marche ne dépend pas de la FC');
  assert.equal(x.descente, '292 m de D-, dont 4 % en pente raide');
  const ultra = terrainDuJourJ(r({ ...raide, effort_jour_j: { duree_h: 10, plat: {}, cote: {}, descente: '' } }));
  assert.match(ultra.marche, /En ultra, marche dès les premières côtes raides/);
});
test('la descente : le RPE, l’effort excentrique et la technique, jamais de marche (coach, 15/12/2026)', () => {
  assert.match(TEXTE_DESCENTE, /RPE/);
  assert.match(TEXTE_DESCENTE, /excentrique des quadriceps/);
  assert.match(TEXTE_DESCENTE, /technique/);
  assert.ok(!/march/.test(TEXTE_DESCENTE));
});
test('sans trace : la marche reste dite ; jamais « 0 % » ; pas de « sans raide » ; sans D-, pas de ligne', () => {
  assert.match(terrainDuJourJ(r({ pentes: null })).marche, /marche/);
  const sans = terrainDuJourJ(r({ pentes: null }));
  assert.ok(!/sans (côte|pente) raide/.test(`${sans.cote} ${sans.descente}`));
  assert.ok(!/0 ?%/.test(`${terrainDuJourJ(r()).cote} ${terrainDuJourJ(r()).descente}`));
  assert.equal(terrainDuJourJ(r({ course: { dplus_m: 0, dmoins_m: 0 } })).descente, null);
});
