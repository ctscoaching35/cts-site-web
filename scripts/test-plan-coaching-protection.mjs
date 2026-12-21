#!/usr/bin/env node
/**
 * LA PROTECTION DU PLAN D'UN COACHING (740) : écrit une fois, plus rien d'automatique ne le touche. Deux niveaux :
 *  - le comportement : des lignes fictives (un plan de coaching, un plan acheté) passent dans chaque passage qui tourne sans réseau ;
 *    le plan de coaching n'est ni écrit, ni envoyé, ni lu pour sa nutrition ou ses cibles ;
 *  - le code : chaque passage automatique applique le helper unique (estPlanDeCoaching / sansPlansDeCoaching / SCHEMA_COACHING).
 *    Un passage ajouté sans le filtre, ou un filtre retiré, fait échouer ce fichier.
 *
 *   node --test scripts/test-plan-coaching-protection.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-envoi-vendu.mjs`).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (['./supabase', './nolio', './ecriture', './rangement', './reperes'].includes(specifier)) return { url: MONDE, shortCircuit: true };
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const M = await import(MONDE);
const D = await import(`${RACINE}lib/app/planCoachingDonnees.ts`);
const Passage = await import(`${RACINE}lib/app/planVenduPassage.ts`);
const Envoi = await import(`${RACINE}lib/app/planVenduEnvoi.ts`);
const Nutrition = await import(`${RACINE}lib/app/planVenduNutrition.ts`);
const Cibles = await import(`${RACINE}lib/app/planVenduCibles.ts`);

const AUJOURDHUI = '2027-02-12';
const PLAN = { course: { nom: 'Trail inventé', date: '2027-03-28', distance_km: 20, dplus_m: 500 }, semaines: [] };
const coaching = (suite = {}) => ({ id: 'pc', compte_id: 'c1', course_date: '2027-03-28', schema: D.SCHEMA_COACHING, nolio_statut: 'coaching', nolio_athlete_id: 'usr_a',
  parametres: null, donnees: { ...PLAN, coaching: true, date_debut: '2027-02-15' }, intake: {}, ...suite });
// Le pire cas : une ligne de coaching qui porterait par erreur le schéma des plans achetés et le statut « actif ».
const coachingMalRange = () => coaching({ id: 'pm', schema: 100, nolio_statut: 'actif',
  donnees: { athlete: { nom: 'X' }, course: { date: '2027-03-28', date_debut_plan: '2027-02-15' }, coaching: true,
    vendu: { plan: PLAN, ecrire_le: '2027-01-01', envoi: { etat: 'en_cours' }, date_achat: '2027-01-01' } } });
const achete = () => ({ id: 'pv', compte_id: 'c2', course_date: '2027-03-28', schema: 100, nolio_statut: 'actif', nolio_athlete_id: 'usr_b', intake: {},
  donnees: { athlete: { nom: 'Y' }, course: { date: '2027-03-28', date_debut_plan: '2027-02-15' }, vendu: { plan: PLAN, ecrire_le: '2027-01-01', envoi: { etat: 'fait' }, date_achat: '2027-01-01' } } });

test('estPlanDeCoaching : le schéma OU le drapeau du moteur ; jamais un plan acheté ni un plan v1', () => {
  assert.equal(D.estPlanDeCoaching({ schema: 101 }), true);
  assert.equal(D.estPlanDeCoaching({ schema: 1, donnees: { coaching: true } }), true);
  assert.equal(D.estPlanDeCoaching({ schema: 100, donnees: { vendu: {} } }), false);
  assert.equal(D.estPlanDeCoaching({ schema: 1, donnees: { coaching: 'true' } }), false);
  assert.equal(D.estPlanDeCoaching(null), false);
  assert.deepEqual(D.sansPlansDeCoaching([{ id: 1, schema: 101 }, { id: 2, schema: 100 }, { id: 3, schema: 1, donnees: { coaching: true } }]).map((x) => x.id), [2]);
});

test('ecrireLesPlansVendus n’écrit ni ne revérifie un plan de coaching (aucun appel au moteur)', async () => {
  const pasEcrit = coachingMalRange();
  pasEcrit.donnees.vendu.plan = null;
  const m = M.nouveauMonde({ plans: [coaching(), pasEcrit] });
  const appels = [];
  const fetchAvant = globalThis.fetch;
  globalThis.fetch = async (...a) => { appels.push(a[0]); throw new Error('réseau interdit'); };
  try {
    assert.deepEqual(await Passage.ecrireLesPlansVendus(AUJOURDHUI), []);
  } finally { globalThis.fetch = fetchAvant; }
  assert.deepEqual(appels, []);
  assert.equal(m.alertes.length, 0);
  assert.deepEqual(m.tables.plans.map((p) => p.donnees.vendu?.plan ?? null), [null, null]);
});

test('envoyerLesPlansVendus ne touche à aucune ligne de coaching, même au statut « actif » ; le plan acheté, lui, est vu', async () => {
  const m = M.nouveauMonde({ plans: [coaching(), coachingMalRange(), achete()] });
  const avant = JSON.stringify(m.tables.plans.slice(0, 2));
  const fetchAvant = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('réseau interdit'); };
  let bilan;
  try { bilan = await Envoi.envoyerLesPlansVendus(60_000, AUJOURDHUI); } finally { globalThis.fetch = fetchAvant; }
  assert.ok(!bilan.some((b) => b.plan === 'pc' || b.plan === 'pm'), JSON.stringify(bilan));
  assert.equal(JSON.stringify(m.tables.plans.slice(0, 2)), avant);
  assert.equal(m.appels.filter((a) => a.methode === 'POST').length, 0);
  assert.equal(m.tables.nolio_envois.length, 0);
});

test('envoyerPlanVendu, la nutrition et les cibles refusent un plan de coaching (lirePlanVendu le dit introuvable)', async () => {
  const m = M.nouveauMonde({ plans: [coaching(), coachingMalRange()] });
  for (const id of ['pc', 'pm']) {
    assert.equal(await Envoi.lirePlanVendu(id), null);
    assert.equal(await Nutrition.mettreAJourLaNutrition(id, { aujourdhui: AUJOURDHUI }), null);
    assert.equal(await Cibles.mettreAJourLesCibles(id, { aujourdhui: AUJOURDHUI }), null);
    assert.equal((await Envoi.envoyerPlanVendu(id, { aujourdhui: AUJOURDHUI })).quoi, 'pas un plan acheté');
  }
  assert.equal(m.appels.length, 0);
});

// ─── Le code : chaque passage applique le helper unique ───────────────────────────────────────────────────────────────

const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');
// Le corps d'une fonction exportée : de sa déclaration à la suivante de premier niveau.
function corps(fichier, nom) {
  const s = lire(fichier);
  const d = s.search(new RegExp(`^(export )?(async )?function ${nom}\\b`, 'm'));
  assert.ok(d >= 0, `${nom} introuvable dans ${fichier}`);
  const suite = s.slice(d + 10).search(/^(export |async function |function |const |type )/m);
  return s.slice(d, suite < 0 ? undefined : d + 10 + suite);
}
const FILTRE = /sansPlansDeCoaching\(|estPlanDeCoaching\(|SCHEMA_COACHING/;
const PASSAGES = [
  ['lib/app/planVenduPassage.ts', 'ecrireLesPlansVendus', 'la nuit (a) et le soir : l’écriture des plans achetés'],
  ['lib/app/planVenduEnvoi.ts', 'envoyerLesPlansVendus', 'la nuit (b) et le soir : les envois, la nutrition, les cibles'],
  ['lib/app/planVenduEnvoi.ts', 'lirePlanVendu', 'envoyerPlanVendu, mettreAJourLaNutrition, mettreAJourLesCibles (ils lisent par lui)'],
  ['lib/app/planVenduRappels.ts', 'envoyerLesRappelsVendus', 'les e-mails J−7, J−4, J−1'],
  ['lib/app/actualisation.ts', 'actualiserPlans', 'la nuit (c) : les plans refaits au moteur du jour'],
  ['lib/app/ecriture.ts', 'plansActifs', 'passageQuotidienLong, les dimanches, les lundis, Hooper'],
  ['lib/app/ecriture.ts', 'plansEnRecuperation', 'les semaines de récupération'],
  ['lib/app/ecriture.ts', 'retirerLaTrameAuDela', 'le retrait de la trame (relance du soir)'],
];
for (const [fichier, nom, quoi] of PASSAGES) {
  test(`le filtre « plan de coaching » est dans ${nom} (${quoi})`, () => {
    assert.match(corps(fichier, nom), FILTRE, `${nom} (${fichier}) n’écarte pas les plans de coaching : un passage automatique le toucherait (740)`);
  });
}

test('passageQuotidienLong ne parcourt que plansActifs ; la relance du soir et la nuit n’appellent que ces passages', () => {
  assert.match(corps('lib/app/ecriture.ts', 'passageQuotidienLong'), /for \(const planId of await plansActifs\(\)\)/);
  const nuit = lire('app/api/plans/actualiser/route.ts');
  const soir = lire('app/api/relance/envoyer/route.ts');
  for (const f of ['ecrireLesPlansVendus', 'envoyerLesPlansVendus', 'actualiserPlans']) assert.ok(nuit.includes(f), f);
  // Aucun passage de la nuit ni du soir n'appelle l'envoi ni l'écriture d'un plan de coaching : ils ne les connaissent pas.
  for (const s of [nuit, soir]) assert.doesNotMatch(s, /PlanDeCoaching|planCoaching/);
});

test('aucun fichier de cron ne référence le module du plan de coaching (un cron ne l’envoie jamais)', () => {
  const crons = ['app/api/plans/actualiser/route.ts', 'app/api/relance/envoyer/route.ts', 'app/api/ecriture/dimanche/route.ts', 'app/api/ecriture/lundi/route.ts', 'app/api/ecriture/questionnaire/route.ts'];
  for (const f of crons) {
    try { assert.doesNotMatch(lire(f), /planCoaching/, f); } catch (e) { if (e.code === 'ENOENT') continue; throw e; }
  }
});

test('seul le geste du coach (actionsPlanCoaching.ts) importe l’écriture et l’envoi du plan de coaching : aucune route, aucun passage', async () => {
  const { readdirSync } = await import('node:fs');
  const fichiers = ['lib', 'app', 'components'].flatMap((d) => readdirSync(`${RACINE}${d}`, { recursive: true }).map((f) => `${d}/${f}`))
    .filter((f) => /\.(ts|tsx)$/.test(f));
  const importeurs = fichiers.filter((f) => /from '[^']*(planCoachingEnvoi|\/planCoaching)'|import\('[^']*planCoaching(Envoi)?'\)/.test(lire(f)));
  // planCoachingEnvoi importe planCoaching (l'accès du coach) ; l'écran, plus tard, passera par actionsPlanCoaching.
  assert.deepEqual(importeurs.sort(), ['lib/app/actionsPlanCoaching.ts', 'lib/app/planCoachingEnvoi.ts']);
});
