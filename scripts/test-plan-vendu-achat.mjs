#!/usr/bin/env node
/**
 * L'ACHAT D'UN PLAN (lot 3a du site des plans) : ce que le site range d'une réponse /v1/plans du plan vendu, une seule
 * fois et sans la santé ; l'écriture à J−3 par le passage de la nuit ; la semaine en cours ; l'onglet « Plan ». Un acheteur
 * inventé, le moteur et la base en faux, sans réseau.
 *
 *   node --test scripts/test-plan-vendu-achat.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-plan-vendu.mjs`).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (['./supabase', './ecriture', './relance'].includes(specifier)) return { url: MONDE, shortCircuit: true };
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const charge = (f) => import(`${RACINE}${f}.ts`);
const M = await import(MONDE);
const R = await charge('lib/app/rangement');
const P = await charge('lib/app/planVenduPassage');
const C = await charge('lib/app/planVenduCompte');
const D = await charge('lib/app/planVenduDonnees');
const E = await charge('lib/app/emailPlanVendu');
const TON_PLAN = JSON.parse(readFileSync(`${RACINE}lib/app/tonPlanExemple/trail-court.json`, 'utf8')).resume.ton_plan;

const QUESTIONNAIRE = { course_nom: 'Trail des Lacs', date_course: '2027-05-30', distance_km: 28, duree_mois: 3, blessure: 'non', coeur: 'oui', medecin: true };
const reponsePlans = (suite = {}) => ({
  plan_id: 'abc', pdf_url: null, donnees_url: null, parametres: null, questionnaire: QUESTIONNAIRE,
  date_achat: '2026-12-18', ecrire_le: '2027-03-05', acheteur: { nolio_email: 'n@exemple.fr', accord_lecture: false },
  resume: { athlete: 'Camille', email: 'Camille@Exemple.fr', course: 'Trail des Lacs', date_course: '2027-05-30', date_debut_plan: '2027-03-08',
    duree_mois: 3, prix_eur: 39, montant_paye_centimes: null },
  ...suite,
});

// Le moteur en faux : les appels retenus, la réponse par route.
function moteur(routes) {
  const appels = [];
  globalThis.fetch = async (url, options = {}) => {
    const route = new URL(url).pathname;
    const corps = options.body ? JSON.parse(options.body) : null;
    appels.push({ route, corps });
    const [statut, reponse] = routes[route]?.(corps) ?? [404, {}];
    return new Response(JSON.stringify(reponse), { status: statut });
  };
  return appels;
}
const RESUME = () => [200, { resume: { ton_plan: TON_PLAN } }];

test('semaine 1 lointaine : les réponses gardées avec l’achat, sans la santé, la page venue du résumé, une seule fois', async () => {
  const m = M.nouveauMonde();
  const appels = moteur({ '/v1/plans': () => [200, reponsePlans()], '/v1/plan-vendu/resume': RESUME });
  const r = await R.rangerLePlan('test_abc', 'http://site');
  assert.equal(r.vendu, true);
  assert.equal(r.aInviter, true);
  const [plan] = m.tables.plans;
  assert.equal(plan.schema, D.SCHEMA_VENDU);
  assert.deepEqual(plan.intake, { course_nom: 'Trail des Lacs', date_course: '2027-05-30', distance_km: 28, duree_mois: 3 });
  assert.doesNotMatch(JSON.stringify(m.tables), /blessure|coeur|medecin/);
  assert.equal(plan.donnees.vendu.plan, null);
  assert.equal(plan.donnees.vendu.ecrire_le, '2027-03-05');
  assert.deepEqual(plan.donnees.vendu.ton_plan, TON_PLAN);
  assert.equal(plan.parametres, undefined);
  assert.equal(plan.nolio_statut, 'a_inviter');
  assert.equal(plan.nolio_email, 'n@exemple.fr');
  assert.equal(plan.coach_id, 'coach');
  assert.equal(plan.accord_lecture_le, undefined);
  assert.equal(appels[1].corps.date_achat, '2026-12-18');
  assert.equal(m.tables.achats[0].montant_centimes, 3900);
  await R.rangerLePlan('test_abc', 'http://site');
  assert.equal(m.tables.plans.length, 1);
  assert.equal(m.tables.achats.length, 1);
});

test('la course achetée entre dans « Ta saison », une seule fois ; jamais en double d’une course déjà posée ce jour-là', async () => {
  const acheter = async (m) => {
    m.session = 'compte-1';
    moteur({ '/v1/plans': () => [200, reponsePlans({ questionnaire: { ...QUESTIONNAIRE, dplus_m: 1200 } })], '/v1/plan-vendu/resume': RESUME });
    await R.rangerLePlan('cs_test_1', 'https://exemple.fr');
  };
  let m = M.nouveauMonde();
  await acheter(m);
  await acheter(m);
  assert.equal(m.tables.courses_saison.length, 1);
  const { compte_id, nom, course_date, principale, distance_km, dplus_m } = m.tables.courses_saison[0];
  assert.deepEqual({ compte_id, nom, course_date, principale, distance_km, dplus_m },
    { compte_id: m.tables.plans[0].compte_id, nom: 'Trail des Lacs', course_date: '2027-05-30', principale: true, distance_km: 28, dplus_m: 1200 });

  m = M.nouveauMonde();
  m.tables.courses_saison = [{ id: 'deja', compte_id: 'compte-1', nom: 'Lacs', course_date: '2027-05-30' }];
  await acheter(m);
  assert.equal(m.tables.plans.length, 1);
  assert.deepEqual(m.tables.courses_saison.map((c) => c.id), ['deja']);
});

test('semaine 1 proche : le plan entier rangé avec sa page ; le moteur muet au résumé ne bloque pas un achat lointain', async () => {
  let m = M.nouveauMonde();
  moteur({ '/v1/plans': () => [200, reponsePlans({ donnees_url: '/v1/plans/abc/donnees', ecrire_le: '2026-12-18' })],
    '/v1/plans/abc/donnees': () => [200, { plan: { semaines: [1], ton_plan: TON_PLAN }, version_moteur: '10.0' }] });
  await R.rangerLePlan('test_abc', 'http://site');
  assert.deepEqual(m.tables.plans[0].donnees.vendu.plan.semaines, [1]);
  assert.equal(m.tables.plans[0].version_moteur, '10.0');
  m = M.nouveauMonde();
  moteur({ '/v1/plans': () => [200, reponsePlans()] });
  await R.rangerLePlan('test_abc', 'http://site');
  assert.equal(m.tables.plans[0].donnees.vendu.ton_plan, null);
});

test('le passage de la nuit : rien avant J−7, revérifie à J−7, écrit à J−3 avec date_achat = ecrire_le, une seule fois', async () => {
  const m = M.nouveauMonde();
  moteur({ '/v1/plans': () => [200, reponsePlans()], '/v1/plan-vendu/resume': RESUME });
  await R.rangerLePlan('test_abc', 'http://site');
  let appels = moteur({ '/v1/plan-vendu/resume': RESUME, '/v1/plan-vendu': () => [200, { plan: { ton_plan: TON_PLAN, semaines: [] }, version_moteur: '10.0' }] });
  assert.deepEqual(await P.ecrireLesPlansVendus('2027-02-28'), []);
  assert.equal(appels.length, 0);
  assert.equal((await P.ecrireLesPlansVendus('2027-03-01'))[0].quoi, 'réponses revérifiées');
  assert.equal(appels.at(-1).route, '/v1/plan-vendu/resume');
  assert.equal((await P.ecrireLesPlansVendus('2027-03-05'))[0].quoi, 'plan écrit');
  assert.equal(appels.at(-1).route, '/v1/plan-vendu');
  assert.equal(appels.at(-1).corps.date_achat, '2027-03-05');
  assert.ok(m.tables.plans[0].donnees.vendu.plan);
  appels = moteur({});
  assert.deepEqual(await P.ecrireLesPlansVendus('2027-03-06'), []);
  assert.equal(appels.length, 0);
  assert.equal(m.alertes.length, 0);
});

test('un échec ou un refus à l’écriture : retenté le lendemain avec la même date, le coach prévenu une fois', async () => {
  const m = M.nouveauMonde();
  moteur({ '/v1/plans': () => [200, reponsePlans()], '/v1/plan-vendu/resume': RESUME });
  await R.rangerLePlan('test_abc', 'http://site');
  moteur({ '/v1/plan-vendu': () => [500, {}] });
  await P.ecrireLesPlansVendus('2027-03-05');
  await P.ecrireLesPlansVendus('2027-03-06');
  assert.equal(m.alertes.length, 1);
  assert.equal(m.tables.plans[0].donnees.vendu.plan, null);
  moteur({ '/v1/plan-vendu': () => [422, { refus: [{ message: 'Non.' }] }] });
  assert.equal((await P.ecrireLesPlansVendus('2027-03-07'))[0].erreur, 'Non.');
  assert.equal(m.alertes.length, 2);
  const appels = moteur({ '/v1/plan-vendu': () => [200, { plan: { semaines: [] } }] });
  await P.ecrireLesPlansVendus('2027-03-08');
  assert.equal(appels[0].corps.date_achat, '2027-03-05');
});

test('707 : la stratégie gardée dans la fiche de sa course part avec l’écriture, hors de ses réponses', async () => {
  const m = M.nouveauMonde();
  moteur({ '/v1/plans': () => [200, reponsePlans()], '/v1/plan-vendu/resume': RESUME });
  await R.rangerLePlan('test_abc', 'http://site');
  const cartes = ['45 à 55 g', '500 à 700 mL', 'Rien', '170 à 200 mg'].map((valeur) => ({ valeur, sous: 'x' }));
  m.tables.courses_gratuites = [{ compte_id: m.tables.plans[0].compte_id, course_date: '2027-05-30', strategie: { entrees: { heures: '4' }, cartes } }];
  const appels = moteur({ '/v1/plan-vendu': () => [200, { plan: { semaines: [] } }] });
  await P.ecrireLesPlansVendus('2027-03-05');
  assert.equal(appels[0].corps.questionnaire.strategie.niveau, 'int');
  const garde = m.tables.plans[0].donnees.vendu;
  assert.equal(garde.nutrition, JSON.stringify(appels[0].corps.questionnaire.strategie));
  assert.equal(m.tables.plans[0].intake.strategie, undefined);
});

test('la semaine en cours, et le plan acheté montré', () => {
  assert.equal(D.semaineEnCours('2027-03-08', 12, '2027-03-07'), null);
  assert.equal(D.semaineEnCours('2027-03-08', 12, '2027-03-08'), 1);
  assert.equal(D.semaineEnCours('2027-03-08', 12, '2027-03-15'), 2);
  assert.equal(D.semaineEnCours('2027-03-08', 12, '2027-07-01'), 12);
  const plans = [{ id: 'b', course_date: '2027-05-30' }, { id: 'a', course_date: '2026-05-01' }];
  assert.equal(C.choisirPlanAchete(plans, undefined, false, '2027-01-01').id, 'b');
  assert.equal(C.choisirPlanAchete(plans, undefined, true, '2027-01-01'), null);
});

test('le cookie ne garde pas un plan passé quand un plan à venir existe', () => {
  const plans = [{ id: 'b', course_date: '2027-05-30' }, { id: 'a', course_date: '2026-05-01' }];
  assert.equal(C.choisirPlanAchete(plans, 'a', false, '2027-01-01').id, 'b');
  assert.equal(C.choisirPlanAchete(plans, 'b', false, '2027-01-01').id, 'b');
  // Plus aucun plan à venir : le passé reste montré.
  assert.equal(C.choisirPlanAchete(plans, 'a', false, '2027-09-01').id, 'a');
});

test('« tu es ici » ne se pose plus sur la dernière semaine après la course', () => {
  assert.equal(D.semaineAMontrer('2027-03-08', 12, '2027-05-30', '2027-05-30'), 12);
  assert.equal(D.semaineAMontrer('2027-03-08', 12, '2027-05-31', '2027-05-30'), null);
  assert.equal(D.semaineAMontrer('2027-03-08', 12, '2027-03-07', '2027-05-30'), null);
  assert.equal(D.semaineAMontrer('2027-03-08', 12, '2027-03-15', '2027-05-30'), 2);
});

test('la confirmation de commande : la commande, la date d’écriture, les CGV ; rien d’un plan qui s’adapte', () => {
  const donnees = { athlete: { nom: 'Camille' }, course: { nom: 'Trail des Lacs', date: '2027-05-30', date_debut_plan: '2027-03-08' },
    vendu: { duree_mois: 3, date_achat: '2026-12-18', ecrire_le: '2027-03-05' } };
  const { texte } = E.contenuConfirmationPlanVendu(donnees, 'http://site/app/plan', { montantCentimes: 3900, payeLe: '2026-12-18T10:00:00Z', dureeMois: 3 });
  assert.match(texte, /s’écrira le vendredi 5 mars/);
  assert.match(texte, /39,00 €/);
  assert.match(texte, /L221-25/);
  assert.doesNotMatch(texte.split('─')[0], /Chaque semaine|ajusté|questions|invitation/);
  const invite = E.contenuConfirmationPlanVendu(donnees, 'http://site/app/plan', { montantCentimes: 3900, payeLe: '2026-12-18T10:00:00Z', dureeMois: 3 },
    'n@exemple.fr', '2026-12-18').texte;
  assert.match(invite, /Nolio t’écrira le lundi 1er mars, une semaine avant ta première semaine, à n@exemple\.fr/);
  assert.doesNotMatch(invite.split('─')[0], /Chaque semaine|ajusté|questions/);
});

test('les écrans : la page « Ton plan » de l’acheteur, le passage de la nuit, la simulation du coach', () => {
  const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');
  assert.match(lire('app/app/plan/page.tsx'), /if \(achete\) return <PlanAchete plan=\{achete\} \/>/);
  assert.match(lire('app/api/plans/actualiser/route.ts'), /ecrireLesPlansVendus\(undefined, \{ soir: false \}\)/);
  assert.match(lire('app/api/relance/envoyer/route.ts'), /await ecrireLesPlansVendus\(\)/);
  assert.match(lire('components/plan/QuestionnairePlan.tsx'), /fetch\(simuler \? '\/plan\/simuler'/);
  assert.match(lire('app/plan/page.tsx'), /simulation=\{simulation\}/);
  assert.match(lire('lib/app/actionsAchat.ts'), /vendu \? '\/app\/plan' : '\/app'/);
});
