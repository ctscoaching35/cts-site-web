#!/usr/bin/env node
/**
 * AVANT LE DÉBUT ET APRÈS UN REMBOURSEMENT (lot 3c : 442, 443, 444, 445) : les réponses modifiables de l'achat à J−3, revérifiées
 * (course, chrono et formule verrouillés), les e-mails J−7, J−4, J−1, l'écriture du vendredi soir, et une préparation
 * arrêtée qui ne s'écrit ni ne part plus. Un acheteur inventé, le moteur, Brevo et la base en faux, sans réseau.
 *
 *   node --test scripts/test-plan-vendu-verification.mjs
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-plan-vendu.mjs`).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (['./supabase', './ecriture', './relance'].includes(specifier)) return { url: MONDE, shortCircuit: true };
    const chemin = specifier.startsWith('@/') ? pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href : specifier;
    try {
      return nextResolve(chemin, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const charge = (f) => import(`${RACINE}${f}.ts`);
const M = await import(MONDE);
const D = await charge('lib/app/planVenduDonnees');
const P = await charge('lib/app/planVenduPassage');
const V = await charge('lib/app/planVenduVerification');
const R = await charge('lib/app/planVenduRappels');
const Q = await charge('lib/questionnairePlan');

// Semaine 1 le lundi 8 mars 2027 : J−7 le 1er, J−4 le 4, J−3 le 5, J−1 le 7.
const REPONSES = { course_nom: 'Trail des Lacs', date_course: '2027-05-30', distance_km: 28, dplus_m: 900, temps_cible: '4h30', sl_position: 1,
  criteres: { intensite: 'parfois', mecanique: 'jamais', renfo: 'jamais' }, cote_min: 6, terrain_sl: 'vallonne', tapis: 'non',
  jours_disponibles: ['mardi', 'jeudi', 'dimanche'], freq_hebdo: 3, jour_sl: 'dimanche', duree_mois: 3 };
const donnees = (suite = {}) => ({ athlete: { nom: 'Camille Test' }, course: { nom: 'Trail des Lacs', date: '2027-05-30', date_debut_plan: '2027-03-08' },
  vendu: { duree_mois: 3, date_achat: '2026-12-18', ecrire_le: '2027-03-05', ton_plan: null, plan: null, version_moteur: null, ...suite } });

function monde(suite, ligne = {}) {
  const m = M.nouveauMonde();
  m.tables.plans.push({ id: 'p1', compte_id: 'c1', schema: 100, course_date: '2027-05-30', nolio_statut: 'a_inviter', intake: REPONSES, donnees: donnees(suite), ...ligne });
  return m;
}
const plan = (m) => m.tables.plans[0];
const vu = (m) => ({ id: 'p1', course_date: '2027-05-30', intake: plan(m).intake, donnees: structuredClone(plan(m).donnees) });

// Le moteur et Brevo en faux : tout appel retenu.
function reseau(refus = null) {
  const appels = [];
  process.env.BREVO_API_KEY = 'cle-d-essai';
  globalThis.fetch = async (url, options = {}) => {
    const u = new URL(url);
    const corps = JSON.parse(options.body ?? 'null');
    appels.push({ hote: u.hostname, route: u.pathname, corps });
    if (u.hostname === 'api.brevo.com') return new Response('{}', { status: 201 });
    if (refus) return new Response(JSON.stringify({ refus: [{ message: refus }] }), { status: 422 });
    return new Response(JSON.stringify(u.pathname.endsWith('resume') ? { resume: { ton_plan: { neuf: true } } } : { plan: { semaines: [] } }), { status: 200 });
  };
  return appels;
}
const mails = (appels) => appels.filter((a) => a.hote === 'api.brevo.com').map((a) => a.corps);

test('la fenêtre : de l’achat à J−3, pour un plan qui s’écrit après l’achat, ni écrit ni arrêté ; on le demande à J−7', () => {
  for (const [jour, ouvert, demande] of [['2026-12-18', true, false], ['2027-02-28', true, false], ['2027-03-01', true, true],
    ['2027-03-05', true, true], ['2027-03-06', false, false]]) {
    assert.equal(D.verificationOuverte(donnees(), jour), ouvert, jour);
    assert.equal(D.tempsDeVerifier(donnees(), jour), demande, jour);
  }
  assert.equal(D.verificationOuverte(donnees({ plan: {} }), '2027-03-02'), false);
  assert.equal(D.verificationOuverte(donnees({ arretee_le: 'x' }), '2027-03-02'), false);
  assert.equal(D.verificationOuverte(donnees({ date_achat: '2027-03-02', ecrire_le: '2027-03-02' }), '2027-03-02'), false);
});

test('le questionnaire pré-rempli redit les réponses de l’achat, à l’identique', () => {
  const e = Q.etatDesReponses(REPONSES);
  assert.deepEqual(Q.questionnaireDuMoteur(e), { ...REPONSES, temps_cible: '4h30' });
  for (const jour of ['2026-12-18', '2027-03-01']) for (const n of Q.ECRANS_REVUS) assert.equal(Q.blocage(n, e, jour), null, `${n} ${jour}`);
});

test('valider : course, chrono et formule verrouillés, le moteur à la date d’écriture, rien de la santé', async () => {
  const m = monde();
  const appels = reseau();
  const r = await V.validerReponsesVendues(vu(m), { jour_sl: 'jeudi', distance_km: 80, temps_cible: '2h00', duree_mois: 6, blessure: 'oui' }, '2027-03-02');
  assert.deepEqual(r, { ok: true });
  assert.equal(appels[0].corps.date_achat, '2027-03-05');
  assert.deepEqual(plan(m).donnees.vendu.reponses_validees, { ...REPONSES, jour_sl: 'jeudi' });
  assert.deepEqual(plan(m).donnees.vendu.ton_plan, { neuf: true });
  assert.deepEqual(plan(m).intake, REPONSES);
});

test('un refus du moteur ou la fenêtre fermée : rien n’est gardé ; « rien n’a changé » garde les réponses de l’achat', async () => {
  const m = monde();
  reseau('Non.');
  assert.deepEqual(await V.validerReponsesVendues(vu(m), { freq_hebdo: 9 }, '2027-03-02'), { ok: false, message: 'Non.' });
  assert.equal(plan(m).donnees.vendu.reponses_validees, undefined);
  reseau();
  assert.equal((await V.validerReponsesVendues(vu(m), null, '2027-03-06')).message, V.VERIFICATION_FERMEE);
  await V.validerReponsesVendues(vu(m), null, '2027-03-02');
  assert.deepEqual(plan(m).donnees.vendu.reponses_validees, REPONSES);
});

test('dès l’achat : les refus du moteur sont tous dits et rien n’est gardé ; une modification acceptée vaut validation', async () => {
  const m = monde();
  let appels = reseau();
  globalThis.fetch = async () => new Response(JSON.stringify({ refus: [{ message: 'Trop de séances.' }, { message: 'Jour non coché.' }] }), { status: 422 });
  assert.deepEqual(await V.validerReponsesVendues(vu(m), { freq_hebdo: 9, jour_sl: 'lundi' }, '2026-12-18'), { ok: false, message: 'Trop de séances. Jour non coché.' });
  assert.equal(plan(m).donnees.vendu.reponses_validees, undefined);
  assert.equal(plan(m).donnees.vendu.ton_plan, null);
  appels = reseau();
  assert.deepEqual(await V.validerReponsesVendues(vu(m), { jour_sl: 'jeudi' }, '2026-12-18'), { ok: true });
  assert.equal(appels[0].route, '/v1/plan-vendu/resume');
  appels = reseau();
  for (const jour of ['2027-03-01', '2027-03-04']) await R.envoyerLesRappelsVendus(jour);
  assert.deepEqual(mails(appels).map((x) => x.subject), ['Vérifie tes réponses avant que ton plan s’écrive']);
});

test('les e-mails : J−7, J−4 seulement sans validation, J−1 ; une fois chacun', async () => {
  const m = monde();
  let appels = reseau();
  for (const jour of ['2026-12-19', '2027-02-28', '2027-03-01', '2027-03-01', '2027-03-02', '2027-03-04', '2027-03-04']) await R.envoyerLesRappelsVendus(jour);
  assert.deepEqual(mails(appels).map((x) => x.subject), ['Vérifie tes réponses avant que ton plan s’écrive', 'Tes réponses : à vérifier avant le vendredi 5 mars']);
  assert.match(mails(appels)[0].textContent, /\/app\/plan\/verifier/);
  plan(m).donnees.vendu.plan = { semaines: [] };
  appels = reseau();
  await R.envoyerLesRappelsVendus('2027-03-07');
  await R.envoyerLesRappelsVendus('2027-03-07');
  assert.deepEqual(mails(appels).map((x) => x.subject), ['Ton plan commence demain']);
  assert.match(mails(appels)[0].textContent, /dès que tu as accepté l’invitation/);
  // Corrigé des mois avant : J−7 part quand même, sans relance J−4.
  monde({ reponses_validees: REPONSES });
  appels = reseau();
  for (const jour of ['2027-03-01', '2027-03-04']) await R.envoyerLesRappelsVendus(jour);
  assert.deepEqual(mails(appels).map((x) => x.subject), ['Vérifie tes réponses avant que ton plan s’écrive']);
  assert.match(mails(appels)[0].textContent, /avec tes dernières réponses/);
});

test('J−3 : écrit au passage du soir sur les dernières réponses validées, pas à celui de la nuit qui le précède', async () => {
  const m = monde({ reponses_validees: { ...REPONSES, jour_sl: 'jeudi' } });
  let appels = reseau();
  await P.ecrireLesPlansVendus('2027-03-05', { soir: false });
  assert.ok(!appels.some((a) => a.route === '/v1/plan-vendu'));
  appels = reseau();
  await P.ecrireLesPlansVendus('2027-03-05');
  assert.equal(appels.at(-1).route, '/v1/plan-vendu');
  assert.equal(appels.at(-1).corps.questionnaire.jour_sl, 'jeudi');
  assert.ok(plan(m).donnees.vendu.plan);
});

test('arrêtée et remboursée : ni écriture, ni e-mail, ni validation', async () => {
  const m = monde({ arretee_le: '2027-02-20T10:00:00Z' });
  const appels = reseau();
  for (const jour of ['2027-03-01', '2027-03-04', '2027-03-05', '2027-03-07']) {
    assert.deepEqual(await P.ecrireLesPlansVendus(jour), []);
    assert.deepEqual(await R.envoyerLesRappelsVendus(jour), []);
  }
  assert.equal((await V.validerReponsesVendues(vu(m), null, '2027-03-02')).ok, false);
  assert.equal(appels.length, 0);
});
