#!/usr/bin/env node
/**
 * LA PROTECTION DU PLAN D'UN COACHING (740, revue le 22/12) : écrit une fois, plus rien d'automatique ne le touche, SAUF un seul passage (772, 773) :
 * le report des corrections du moteur (app/api/plans/corrections, lib/app/planCoachingCorrections.ts ; sa règle : test-plan-coaching-corrections.mjs). Le plan vit dans la table `plans_coaching`,
 * la ligne `plans` de l'objectif garde son schéma d'origine (l'app du coaché la lit). Trois niveaux :
 *  - la table n'est ouverte que par planCoaching, planCoachingEnvoi, planCoachingStockage (et son drapeau par plansALaMain) ;
 *  - l'objectif qui a un plan de coaching est « à la main » : chaque passage qui écrit dans Nolio passe par plansALaMain, et le test le vérifie ;
 *  - les lignes d'avant (schéma 101, drapeau dans `donnees`) restent écartées, inoffensives. Le reste du fichier :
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
const Stockage = await import(`${RACINE}lib/app/planCoachingStockage.ts`);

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

// Le seul cron qui touche au plan de coaching : les corrections du moteur.
const CRON_PERMIS = '/api/plans/corrections';

test('aucun autre cron de vercel.json ne référence le plan de coaching (seul le report des corrections du moteur)', () => {
  const chemins = [...new Set(JSON.parse(lire('vercel.json')).crons.map((c) => c.path))];
  assert.ok(chemins.includes(CRON_PERMIS));
  for (const c of chemins) {
    const route = lire(`app${c}/route.ts`);
    if (c === CRON_PERMIS) {
      assert.match(route, /CRON_SECRET/);
      assert.match(route, /corrigerLesPlans/);
      assert.doesNotMatch(route, /planCoachingEnvoi|envoyerLePlanDeCoaching|genererLePlanDeCoaching/, 'il n’envoie ni ne génère un plan');
    } else assert.doesNotMatch(route, /planCoaching|PlanDeCoaching/, c);
  }
  // Ses horaires : le dimanche matin seulement.
  for (const x of JSON.parse(lire('vercel.json')).crons.filter((y) => y.path === CRON_PERMIS)) assert.match(x.schedule, /^\d+ [5-9] \* \* 0$/);
});

test('le geste du coach et le report des corrections importent seuls l’écriture et l’envoi du plan de coaching', async () => {
  const { readdirSync } = await import('node:fs');
  const fichiers = ['lib', 'app', 'components'].flatMap((d) => readdirSync(`${RACINE}${d}`, { recursive: true }).map((f) => `${d}/${f}`))
    .filter((f) => /\.(ts|tsx)$/.test(f));
  const importeurs = fichiers.filter((f) => /from '[^']*(planCoachingEnvoi|\/planCoaching)'|import\('[^']*planCoaching(Envoi)?'\)/.test(lire(f)));
  // planCoachingEnvoi importe planCoaching (l'accès du coach) ; l'écran, plus tard, passera par actionsPlanCoaching.
  assert.deepEqual(importeurs.sort(), ['lib/app/actionsPlanCoaching.ts', 'lib/app/planCoachingCorrections.ts', 'lib/app/planCoachingEnvoi.ts']);
  // Le report des corrections n'est appelé que par sa route et par le clic du coach.
  assert.deepEqual(fichiers.filter((f) => /from '[^']*planCoachingCorrections'/.test(lire(f))).sort(), ['app/api/plans/corrections/route.ts', 'lib/app/actionsPlanCoaching.ts']);
});

// ─── 22/12 : le plan vit à part, la ligne de l'objectif garde son schéma d'origine ───────────────────────────────────────

// Le coaché « à la main » : sa ligne `plans` est celle d'avant (schéma 1, paramètres, statut actif), son plan de coaching est dans `plans_coaching`.
const v1Avec = (suite = {}) => ({ id: 'pg', compte_id: 'c3', course_date: '2027-03-28', schema: 1, nolio_statut: 'actif', nolio_athlete_id: 'usr_c', demarre_le: null,
  parametres: { champs: {} }, donnees: { schema: 1, course: { nom: 'Trail inventé' } }, intake: {}, ...suite });
const PLAN_STOCKE = { id: 'pg', donnees: { ...PLAN, coaching: true, date_debut: '2027-02-15', semaines: [{ numero: 1, nolio: { seances: [{ id: 's1' }] } }] } };

test('les passages de plans achetés (écriture, envoi, nutrition, cibles, rappels) ne lisent, n’écrivent ni n’envoient rien pour un objectif qui a un plan de coaching', async () => {
  const m = M.nouveauMonde({ plans: [v1Avec(), achete()], plans_coaching: [{ plan_id: 'pg', donnees: PLAN_STOCKE.donnees }] });
  const avant = JSON.stringify([m.tables.plans[0], m.tables.plans_coaching]);
  const fetchAvant = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('réseau interdit'); };
  try {
    await Envoi.envoyerLesPlansVendus(60_000, AUJOURDHUI);
    assert.equal(await Envoi.lirePlanVendu('pg'), null);
    assert.equal(await Nutrition.mettreAJourLaNutrition('pg', { aujourdhui: AUJOURDHUI }), null);
    assert.equal(await Cibles.mettreAJourLesCibles('pg', { aujourdhui: AUJOURDHUI }), null);
    assert.equal((await Envoi.envoyerPlanVendu('pg', { aujourdhui: AUJOURDHUI })).quoi, 'pas un plan acheté');
  } finally { globalThis.fetch = fetchAvant; }
  assert.equal(JSON.stringify([m.tables.plans[0], m.tables.plans_coaching]), avant);
  assert.equal(m.appels.filter((a) => a.methode !== 'GET').length, 0);
  assert.ok(m.tables.nolio_envois.every((e) => e.plan_id !== 'pg'));
});

test('le drapeau « a un plan de coaching » : les objectifs de la table, rien sans elle ; une panne n’est pas prise pour « aucun »', async () => {
  M.nouveauMonde({ plans_coaching: [{ plan_id: 'pg', donnees: {} }, { plan_id: 'ph', donnees: {} }] });
  assert.deepEqual([...await Stockage.objectifsAvecUnPlanDeCoaching()].sort(), ['pg', 'ph']);
  M.nouveauMonde({});
  assert.equal((await Stockage.objectifsAvecUnPlanDeCoaching()).size, 0);
  assert.equal(Stockage.tableAbsente({ code: '42P01' }), true);
  assert.equal(Stockage.tableAbsente({ code: 'PGRST205', message: 'Could not find the table' }), true);
  assert.equal(Stockage.tableAbsente({ code: '08006', message: 'connection failure' }), false);
});

// Chaque passage qui écrit dans Nolio sans clic du coach écarte, par plansALaMain, un objectif qui a un plan de coaching.
test('plansALaMain ajoute les objectifs qui ont un plan de coaching (le drapeau unique des passages qui écrivent dans Nolio)', () => {
  assert.match(corps('lib/app/ecriture.ts', 'plansALaMain'), /objectifsAvecUnPlanDeCoaching\(\)/);
  assert.match(corps('lib/app/ecriture.ts', 'retirerLaTrameAuDela'), /objectifsAvecUnPlanDeCoaching\(\)/);
});
const ECRIVENT = [
  ['lib/app/ecriture.ts', 'plansActifs', 'le dimanche, le lundi, Hooper, la reprise du soir, les rappels : tout passe par plansActifs'],
  ['lib/app/ecriture.ts', 'plansEnRecuperation', 'les semaines de récupération'],
  ['lib/app/ecriture.ts', 'departsDuJour', 'les départs programmés et le passage du soir'],
  ['lib/app/ecriture.ts', 'demarrerObjectif', 'un départ (relire l’équipe, adhésion, départ du coach)'],
  ['lib/app/ecriture.ts', 'rattraperLaSemaine', '« Réessayer » et la reprise du soir'],
  ['lib/app/actualisation.ts', 'actualiserPlans', 'la nuit (c) : le plan v1 se refait dans la base, mais Nolio n’est pas réaligné'],
];
for (const [fichier, nom, quoi] of ECRIVENT) {
  test(`${nom} passe par plansALaMain (${quoi})`, () => {
    assert.match(corps(fichier, nom), /plansALaMain\(\)/, `${nom} (${fichier}) n’écarte pas les objectifs « à la main » : il écrirait dans le Nolio d’un coaché qui a un plan de coaching`);
  });
}

test('actualiserPlans : le réalignement de la trame dans Nolio est sauté pour tout objectif « à la main » ou qui a un plan de coaching', () => {
  assert.match(corps('lib/app/actualisation.ts', 'actualiserPlans'), /o && !aLaMain\.has\(p\.id as string\)\s*\? await realignerTrame/);
});

test('la table plans_coaching n’est ouverte que par le plan de coaching (génération, envoi, stockage) et par le drapeau de plansALaMain', async () => {
  const { readdirSync } = await import('node:fs');
  const fichiers = ['lib', 'app', 'components'].flatMap((d) => readdirSync(`${RACINE}${d}`, { recursive: true }).map((f) => `${d}/${f}`)).filter((f) => /\.(ts|tsx)$/.test(f));
  const lecteurs = fichiers.filter((f) => /plans_coaching|TABLE_PLANS_COACHING/.test(lire(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')));
  assert.deepEqual(lecteurs.sort(), ['lib/app/planCoachingEnvoi.ts', 'lib/app/planCoachingStockage.ts']);
  // Les autres passent par ses fonctions : seuls ces fichiers importent le stockage.
  const importeurs = fichiers.filter((f) => /from '[^']*planCoachingStockage'/.test(lire(f)));
  assert.deepEqual(importeurs.sort(), ['app/app/coach/athlete/[id]/page.tsx', 'app/app/coach/plan/[id]/generer/page.tsx', 'lib/app/ecriture.ts', 'lib/app/planCoaching.ts', 'lib/app/planCoachingCorrections.ts', 'lib/app/planCoachingEnvoi.ts']);
});

test('aucun passage automatique ne lit le plan gardé : ni plansActifs, ni la nuit, ni le soir, ni les envois de plans achetés', () => {
  for (const f of ['lib/app/actualisation.ts', 'lib/app/planVenduEnvoi.ts', 'lib/app/planVenduPassage.ts', 'lib/app/planVenduRappels.ts', 'app/api/plans/actualiser/route.ts', 'app/api/relance/envoyer/route.ts']) {
    assert.doesNotMatch(lire(f), /plans_coaching|planCoachingStockage|lirePlanDeCoaching|garderLePlanDeCoaching/, f);
  }
});
