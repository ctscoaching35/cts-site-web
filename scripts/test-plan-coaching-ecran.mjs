#!/usr/bin/env node
/**
 * L'ÉCRAN DU PLAN D'UN COACHING, côté coach (structure) : le bouton sur la page du coaché et ses états (à générer, envoi à reprendre, envoyé, déjà lancé à l'ancienne),
 * un seul geste « générer et envoyer » après une confirmation qui dit ce qui part, pas de relecture, la SL qui ne descend pas sous la minimale, la démonstration qui refuse sans rien appeler, et aucun geste
 * (générer, envoyer) appelé à l'affichage. Sans réseau ni base.
 *
 *   node --test scripts/test-plan-coaching-ecran.mjs
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try { return nextResolve(specifier, context); } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const E = await import(`${RACINE}lib/app/ecranPlanCoaching.ts`);
const M = await import(`${RACINE}lib/app/planCoachingMoteur.ts`);
const D = await import(`${RACINE}lib/app/demonstrationCoachPlan.ts`);
const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');

const ECRAN = lire('components/app/coach/GenererLePlan.tsx');
const PAGE = lire('app/app/coach/plan/[id]/generer/page.tsx');
const OBJECTIFS = lire('components/app/ObjectifsAVerifier.tsx');
const ACTIONS = lire('lib/app/actionsPlanCoaching.ts');

test('le bouton, sur la page du coaché : à générer, brouillon, envoyé ; un objectif déjà lancé à l’ancienne n’a pas de génération', () => {
  // `coaching` : un plan existe dans plans_coaching ; la ligne de l'objectif, elle, garde son schéma d'origine.
  assert.equal(E.etatDuBouton({ demarre_le: null }), 'aucun');
  assert.equal(E.etatDuBouton({ demarre_le: '2026-11-01T18:00:00Z' }), 'aucun'); // lancé à l'ancienne : la génération reste proposée (22/12)
  assert.equal(E.etatDuBouton({ coaching: true, envoi: null }), 'brouillon');
  assert.equal(E.etatDuBouton({ coaching: true, envoi: { etat: 'en_cours' } }), 'envoye');
  assert.equal(E.etatDuBouton({ coaching: true, envoi: { etat: 'fait' }, demarre_le: '2026-11-01' }), 'envoye');
  assert.equal(E.TEXTES_PLAN.generer, 'Générer le plan de cette course');
  assert.match(E.TEXTES_PLAN.ancien, /semaine par semaine/);
  // La page du coaché le pose sur chaque objectif à venir ; la liste montre un geste par état, et la phrase pour l'ancien.
  assert.match(lire('app/app/coach/athlete/[id]/page.tsx'), /plan: etatDuBouton\(\{ coaching: plansDeCoaching\.has\(o\.plan_id\) \? true : undefined, envoi: plansDeCoaching\.get\(o\.plan_id\)\?\.envoi, demarre_le: p\?\.demarre_le \}\)/);
  assert.match(OBJECTIFS, /const genere = o\.plan === 'brouillon' \|\| o\.plan === 'envoye';/);
  assert.match(OBJECTIFS, /const aReprendre = genere && o\.envoi !== 'envoye';/);
  assert.match(OBJECTIFS, /\{TEXTES_PLAN\.reprendreLEnvoi\} ›/);
  assert.match(OBJECTIFS, /\{TEXTES_PLAN\.genererSonPlan\} ›/);
  assert.match(OBJECTIFS, /o\.plan === 'ancien' \? TEXTES_PLAN\.ancien/);
  assert.match(OBJECTIFS, /href=\{lienDuPlan\(o\.planId\)\}/);
  assert.equal(E.lienDuPlan('p1'), '/app/coach/plan/p1/generer');
});

test('l’écran a ses trois états : les étapes (à générer), l’envoi à reprendre (le plan gardé, pas de régénération), l’envoyé', () => {
  for (const titre of ['Étape 1 · Ce que je sais déjà', 'À compléter', 'Étape 2 · Départ et sortie longue', 'Étape 3 · Générer et envoyer', 'Envoi à reprendre']) assert.ok(ECRAN.includes(titre), titre);
  assert.match(ECRAN, /\{etat\.etat === 'aucun' && etapes\}/);
  assert.match(ECRAN, /const aReprendre = etat\.etat === 'brouillon' \|\| \(etat\.etat === 'envoye' && etat\.envoi === 'en_cours'\)/);
  assert.match(ECRAN, /\{aReprendre && \(/);
  assert.match(ECRAN, /\{fait && \(/);
  // Les étapes ne se montrent que sans plan : généré ou envoyé, plus de formulaire, donc plus de régénération.
  assert.equal(ECRAN.match(/&& etapes\}/g).length, 1);
  const apres = ECRAN.slice(ECRAN.indexOf('{aReprendre && ('), ECRAN.indexOf("{etat.etat === 'aucun' && etapes}"));
  assert.doesNotMatch(apres, /genererEtEnvoyer|demander|genererLePlan/);
  assert.match(apres, /onClick=\{envoyer\}[^>]*>\{enCours === 'envoyer' \? 'Envoi dans Nolio…' : TEXTES_PLAN\.reprendre\}/);
  assert.match(E.TEXTES_PLAN.apresEnvoi, /tu le retouches là-bas\. Il ne change plus tout seul/);
  assert.match(E.TEXTES_PLAN.envoiEnCours, /ne pose que ce qui manque.*ne se regénère pas/);
});

test('pas de relecture (coach, 21/12) : ni page, ni lien, ni « Régénérer », ni brouillon dit au coach', () => {
  assert.equal(existsSync(`${RACINE}app/app/coach/plan/[id]/generer/relire/page.tsx`), false);
  for (const f of [ECRAN, PAGE, OBJECTIFS, lire('lib/app/ecranPlanCoaching.ts'), lire('lib/app/demonstrationCoachPlan.ts')]) assert.doesNotMatch(f, /generer\/relire|Relire le plan|Régénérer|[Bb]rouillon ?<|'Brouillon'|· brouillon/);
  assert.deepEqual([...D.ETATS_DE_DEMONSTRATION], ['aucun', 'reprise', 'envoye']);
  assert.equal(D.etatVoulu('brouillon'), 'aucun');
});

test('un seul geste : la confirmation dit ce qui part, puis générer et envoyer s’enchaînent ; l’envoi ne part que si la génération a réussi', () => {
  assert.equal(E.TEXTES_PLAN.genererEtEnvoyer('Chloé'), 'Générer et envoyer dans le Nolio de Chloé');
  const t = E.TEXTES_PLAN.confirmation('Chloé', '2027-01-11');
  assert.match(t, /plan entier part d’un coup dans le Nolio de Chloé/);
  assert.match(t, /du lundi 11 janvier 2027 à la course/);
  assert.match(t, /Rien n’est supprimé dans Nolio/);
  assert.match(t, /les séances déjà programmées restent/);
  assert.match(t, /Tu le relis et tu le retouches dans Nolio/);
  assert.match(E.TEXTES_PLAN.confirmation('Alice', '2027-02-01'), /le Nolio d’Alice, du lundi 1er février 2027/);
  // Le bouton ouvre la confirmation (après avoir vérifié la SL) ; seul « Oui, générer et envoyer » lance les gestes.
  assert.match(ECRAN, /<button type="button" onClick=\{demander\}/);
  assert.match(ECRAN, /function demander\(\) \{[\s\S]*?setAConfirmer\(true\);\n  \}/);
  assert.doesNotMatch(ECRAN.slice(ECRAN.indexOf('function demander()'), ECRAN.indexOf('async function genererEtEnvoyer()')), /genererLePlan|envoyerLePlan|envoyer\(\)/);
  assert.match(ECRAN, /<button type="button" onClick=\{genererEtEnvoyer\} className=\{BOUTON\}>\{TEXTES_PLAN\.confirmer\}<\/button>/);
  assert.match(ECRAN, /TEXTES_PLAN\.confirmation\(prenom, String\(saisie\.date_debut \?\? ''\)\)/);
  // Dans l'ordre : générer ; un refus arrête tout (rangé à son champ) ; sinon seulement, l'envoi.
  const geste = ECRAN.slice(ECRAN.indexOf('async function genererEtEnvoyer()'), ECRAN.indexOf('async function envoyer()'));
  assert.match(geste, /const r = await genererLePlan\(planId, saisie\);\n    if \(!r\.ok\) \{ setEnCours\(null\); ranger\(r\.refus, r\.message\); return; \}[\s\S]*await envoyer\(\);/);
});

test('aucun geste n’est appelé à l’affichage : générer et envoyer seulement dans leurs fonctions de clic ; la page ne fait que préparer', () => {
  assert.equal(ECRAN.match(/genererLePlan\(/g).length, 1);
  assert.equal(ECRAN.match(/envoyerLePlan\(/g).length, 1);
  assert.match(ECRAN, /async function envoyer\(\) \{[\s\S]*?await envoyerLePlan\(planId\)/);
  // Ni effet ni appel au montage : préparer ne repart que d'une saisie (changer → relire) ou d'un clic.
  assert.doesNotMatch(ECRAN, /useEffect|useLayoutEffect/);
  assert.doesNotMatch(PAGE, /genererLePlan|envoyerLePlan/);
  assert.match(PAGE, /await preparerLePlan\(id, saisie\)/);
  // L'écran passe par la porte du coach : il n'importe ni le socle ni l'envoi (scripts/test-plan-coaching-protection.mjs).
  for (const f of [ECRAN, PAGE, OBJECTIFS]) assert.doesNotMatch(f, /from '[^']*(planCoachingEnvoi|\/planCoaching|planCoachingMoteur)'/);
  // Ni la nuit ni la relance du soir ne sont appelées d'ici.
  for (const f of [ECRAN, PAGE]) assert.doesNotMatch(f, /plans\/actualiser|relance\/envoyer/);
});

test('les champs de l’écran couvrent le questionnaire du moteur, avec la même source ; les curseurs sont ceux du coach', () => {
  const duMoteur = M.CHAMPS_DU_QUESTIONNAIRE.filter((c) => !['sl_actuelle_min', 'date_debut'].includes(c.champ));
  assert.deepEqual(E.CHAMPS_DE_L_ECRAN.map((c) => c.champ).sort(), duMoteur.map((c) => c.champ).sort());
  for (const c of duMoteur) assert.equal(E.CHAMPS_DE_L_ECRAN.find((x) => x.champ === c.champ).source, c.source, c.champ);
  assert.deepEqual(E.CHAMPS_DE_L_ECRAN.filter((c) => c.groupe === 'curseurs').map((c) => c.cle), ['intensite', 'mecanique', 'renfo']);
  assert.match(E.TEXTES_PLAN.curseurs, /jamais demandés à l’athlète/);
  // Un refus du moteur va au bon champ ; sans champ connu, il se dit près du bouton.
  assert.equal(E.champDuRefus('criteres.intensite'), 'intensite');
  assert.equal(E.champDuRefus('sl_actuelle_min'), 'sl_actuelle_min');
  assert.equal(E.champDuRefus('date_debut'), 'date_debut');
  assert.equal(E.champDuRefus('questionnaire'), null);
  assert.equal(E.valeurDuQuestionnaire({ criteres: { mecanique: 'parfois' } }, 'criteres.mecanique'), 'parfois');
  // Le message d'un refus est montré, jamais son code.
  assert.doesNotMatch(ECRAN, /\.code\b/);
});

test('la sortie longue : préremplie à la minimale, montée librement, jamais descendue ; le départ proposé tombe avant la course', () => {
  assert.equal(E.slProposee(null, 105), 105);
  assert.equal(E.slProposee(90, 105), 105);
  assert.equal(E.slProposee(150, 105), 150);
  assert.equal(E.slProposee(90, null), 90);
  assert.equal(E.refusDeLaSl(105, 105), null);
  assert.match(E.refusDeLaSl(100, 105), /Au moins 1 h 45/);
  assert.match(E.refusDeLaSl(20, null), /30 min à 6 h/);
  assert.match(E.refusDeLaSl(null, null), /Il manque/);
  assert.equal(E.departPropose('2026-12-21', '2027-04-18'), '2026-12-28');
  assert.equal(E.departPropose('2026-12-23', '2027-04-18'), '2026-12-28');
  assert.equal(E.departPropose('2026-12-23', '2026-12-26'), '2026-12-23');
  assert.equal(E.dureeDite(105), '1 h 45');
  assert.equal(E.dureeDite(120), '2 h');
  assert.equal(E.dureeDite(45), '45 min');
  // Le champ n'est jamais bloqué : pas de `disabled` ni de `readOnly` sur la SL ni sur le départ.
  const etape2 = ECRAN.slice(ECRAN.indexOf('Étape 2'), ECRAN.indexOf('Étape 3'));
  assert.doesNotMatch(etape2, /disabled|readOnly/);
  // Le départ : prérempli par la page (le lundi qui vient), modifiable, borné d'aujourd'hui à la course ; n'importe quel jour (pas de pas de 7).
  assert.match(PAGE, /const debut = departPropose\(jour, course\.date\);/);
  assert.match(PAGE, /const saisie: Saisie = \{ date_debut: debut \};/);
  assert.match(etape2, /type="date" min=\{aujourdhui\} max=\{f\.course\.date \|\| undefined\} value=\{String\(saisie\.date_debut \?\? ''\)\}\s+onChange=\{\(e\) => changer\('date_debut', e\.target\.value\)\}/);
  assert.doesNotMatch(etape2, /step=\{7\}/);
});

test('la démonstration : les trois gestes refusent ou répondent sans moteur ni Nolio ; l’écran y montre ses états', async () => {
  assert.match(ACTIONS, /const enDemonstration = \(planId: string\) => estPlanDeDemonstration\(planId\) \|\| demonstrationCoachOuverte\(\)/);
  assert.match(ACTIONS, /genererLePlan[\s\S]*?if \(enDemonstration\(planId\)\) return \{ ok: false, message: REFUS_DEMONSTRATION \}/);
  assert.match(ACTIONS, /envoyerLePlan[\s\S]*?if \(enDemonstration\(planId\)\) return \{ ok: false, message: REFUS_DEMONSTRATION, poses: 0, fini: false, aReprendre: false \}/);
  // Préparer, en démonstration : le socle est appelé sans le jour de départ (il ne demande alors rien au moteur), la SL minimale est inventée.
  const vus = [];
  const socle = async (s) => { vus.push(s); return { ok: true, questionnaire: { course_nom: 'Trail inventé' }, manquants: [{ champ: 'date_debut' }, { champ: 'sl_actuelle_min' }], sl_minimale: null }; };
  const f = await D.preparerEnDemonstration(socle, { date_debut: '2026-11-16', terrain_sl: 'vallonne' });
  assert.equal(vus[0].date_debut, null);
  assert.deepEqual(f.manquants, [{ champ: 'sl_actuelle_min' }]);
  assert.equal(f.questionnaire.date_debut, '2026-11-16');
  assert.deepEqual(f.sl_minimale, { minutes: D.SL_MINIMALE_DE_DEMONSTRATION, version: D.VERSION_DE_DEMONSTRATION });
  const sansDepart = await D.preparerEnDemonstration(socle, {});
  assert.equal(sansDepart.sl_minimale, null);
  assert.deepEqual(await D.preparerEnDemonstration(async () => ({ ok: false, message: 'Réservé au coach de cet objectif.' }), {}), { ok: false, message: 'Réservé au coach de cet objectif.' });
  assert.deepEqual(D.etatDeDemonstration('envoye'), { etat: 'envoye', envoi: 'fait' });
  assert.deepEqual(D.etatDeDemonstration('reprise'), { etat: 'envoye', envoi: 'en_cours' });
  assert.deepEqual(D.etatDeDemonstration('aucun'), { etat: 'aucun' });
  assert.equal(D.etatVoulu('n-importe-quoi'), 'aucun');
  // Les états de démonstration ne s'ouvrent que la démonstration ouverte.
  assert.match(PAGE, /const voulu = demonstration \? etatVoulu\(\(await searchParams\)\.etat\) : 'aucun'/);
});

test('le dénivelé et la trace : le D− ne se demande pas s’il manque, le D+ seulement s’il manque ; la trace est facultative, une ligne dit ce qui part', () => {
  // « À compléter » ne porte que ce que le socle dit manquant, sans le dénivelé négatif ; ce qui est connu reste une ligne modifiable.
  assert.match(ECRAN, /const manquants = CHAMPS_DE_L_ECRAN\.filter\(\(c\) => aCompleter\.has\(c\.champ\) && c\.cle !== 'dmoins_m'\)/);
  assert.match(ECRAN, /const connus = CHAMPS_DE_L_ECRAN\.filter\(\(c\) => !aCompleter\.has\(c\.champ\)\)/);
  assert.match(ECRAN, /new Set\(\[\.\.\.initial\.manquants, \.\.\.initial\.facultatifs\]\.map\(\(m\) => m\.champ\)\)/);
  assert.equal(M.CHAMPS_DU_QUESTIONNAIRE.find((c) => c.champ === 'dplus_m').facultatif, undefined);
  assert.equal(M.CHAMPS_DU_QUESTIONNAIRE.find((c) => c.champ === 'dmoins_m').facultatif, true);
  assert.equal(E.CHAMPS_DE_L_ECRAN.some((c) => /gpx|trace/i.test(c.cle)), false);
  // La trace se donne ici, facultative (25/12 : le long questionnaire n'est plus sur le chemin).
  assert.equal((ECRAN.match(/type="file"/g) ?? []).length, 1);
  assert.match(ECRAN, /donnerLaTraceDuPlan\(planId, envoiGpx\)/);
  assert.match(ECRAN, /const trace = Boolean\(f\.questionnaire\.gpx\)/);
  assert.match(ECRAN, /\{trace \? TEXTES_PLAN\.avecTrace : TEXTES_PLAN\.sansTrace\}/);
  assert.equal(E.TEXTES_PLAN.sansTrace, 'Sans trace GPX, le plan part de la distance et du D+.');
});

test('la page de l’objectif ne renvoie plus nulle part (la ligne garde sa forme d’origine) ; rien n’invite le coaché à écrire au coach', () => {
  assert.doesNotMatch(lire('app/app/coach/plan/[id]/page.tsx'), /redirect\(/);
  for (const f of [ECRAN, PAGE, lire('lib/app/ecranPlanCoaching.ts')]) assert.doesNotMatch(f, /écris à ton coach|contacte ton coach|Écris-nous|échange avec/i);
});

test('le choix du plan (796) : sous le jour de départ, avant la sortie longue ; phases comptées, plan d’office coché, retrait dit, confirmation qui le nomme', () => {
  const s = (bloc, n, type = 'charge') => Array.from({ length: n }, () => ({ bloc, type }));
  const quatre = { mois: 4, defaut: true, choisi: true, semaines: [...s('fondations', 1, 'assimilation'), ...s('developpement', 4), ...s('specifique', 6), ...s('affutage', 2, 'affutage')] };
  const six = { mois: 6, defaut: false, choisi: false, semaines: [...s('developpement', 1, 'assimilation'), ...s('specifique', 9), ...s('specifique', 1, 'assimilation'), ...s('affutage', 2, 'affutage')] };
  assert.equal(E.demarreEn(quatre), 'Démarre en fondations');
  assert.equal(E.demarreEn(six), 'Démarre en développement');
  assert.deepEqual(E.comptesDesPhases(quatre.semaines).map((c) => [c.phase, c.semaines, c.allegee]), [['fondations', 1, true], ['developpement', 4, false], ['specifique', 6, false], ['affutage', 2, false]]);
  assert.equal(E.comptesDesPhases(six.semaines)[1].allegee, false);
  assert.equal(E.planCoche([quatre, six], null).mois, 4);
  assert.equal(E.planCoche([quatre, six], 6).mois, 6);
  assert.equal(E.planCoche([six], 4).mois, 6);
  assert.equal(E.planCoche([], 4), null);
  assert.equal(E.plansQuiTiennent(2, 13), 'Deux plans tiennent dans ces 13 semaines.');
  assert.equal(E.choixRetire(4, [six]), 'Avec ce départ, un seul plan est possible. Ton choix est retiré.');
  assert.match(E.choixRetire(3, [quatre, six]), /le plan 3 mois n’est plus possible\. Ton choix est retiré/);
  assert.equal(E.TEXTES_PLAN.planChoisi(six), 'Plan 6 mois, démarre en développement.');
  assert.equal(E.champDuRefus('duree_mois'), 'duree_mois');
  const etape2 = ECRAN.slice(ECRAN.indexOf('Étape 2'), ECRAN.indexOf('Étape 3'));
  assert.ok(etape2.indexOf('plan-date-debut') < etape2.indexOf('<ChoixDuPlan') && etape2.indexOf('<ChoixDuPlan') < etape2.indexOf('plan-sl'));
  assert.match(ECRAN, /coche && plans\.length > 1 && <b>\{TEXTES_PLAN\.planChoisi\(coche\)\}/);
  assert.match(ECRAN, /if \(cle === 'sl_actuelle_min'\) setRemontee\(false\); else relire\(s\);/);
  const choix = lire('components/app/coach/ChoixDuPlan.tsx');
  assert.match(choix, /plans\.length === 1/);
  assert.match(choix, /type="radio"/);
});
