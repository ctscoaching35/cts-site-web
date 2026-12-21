#!/usr/bin/env node
/**
 * L'ÉCRAN DU PLAN D'UN COACHING, côté coach (structure) : le bouton sur la page du coaché et ses états (à générer, brouillon, envoyé, déjà lancé à l'ancienne),
 * la confirmation de l'envoi qui dit ce qui part, la SL qui ne descend pas sous la minimale, la démonstration qui refuse sans rien appeler, et aucun geste
 * (générer, envoyer) appelé à l'affichage. Sans réseau ni base.
 *
 *   node --test scripts/test-plan-coaching-ecran.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
const RELIRE = lire('app/app/coach/plan/[id]/generer/relire/page.tsx');
const OBJECTIFS = lire('components/app/ObjectifsAVerifier.tsx');
const ACTIONS = lire('lib/app/actionsPlanCoaching.ts');

test('le bouton, sur la page du coaché : à générer, brouillon, envoyé ; un objectif déjà lancé à l’ancienne n’a pas de génération', () => {
  assert.equal(E.etatDuBouton({ schema: 1, demarre_le: null }), 'aucun');
  assert.equal(E.etatDuBouton({ schema: 1, demarre_le: '2026-11-01T18:00:00Z' }), 'ancien');
  assert.equal(E.etatDuBouton({ schema: 101, coaching: true, envoi: null }), 'brouillon');
  assert.equal(E.etatDuBouton({ schema: 101, coaching: true, envoi: { etat: 'en_cours' } }), 'envoye');
  assert.equal(E.etatDuBouton({ schema: 101, coaching: true, envoi: { etat: 'fait' }, demarre_le: '2026-11-01' }), 'envoye');
  assert.equal(E.TEXTES_PLAN.generer, 'Générer le plan de cette course');
  assert.match(E.TEXTES_PLAN.ancien, /semaine par semaine/);
  // La page du coaché le pose sur chaque objectif à venir ; la liste montre un geste par état, et la phrase pour l'ancien.
  assert.match(lire('app/app/coach/athlete/[id]/page.tsx'), /plan: etatDuBouton\(\{ schema: p\?\.schema, coaching: p\?\.coaching, envoi: p\?\.envoi, demarre_le: p\?\.demarre_le \}\)/);
  assert.match(OBJECTIFS, /o\.plan === 'aucun' \? TEXTES_PLAN\.generer : o\.plan === 'brouillon' \? TEXTES_PLAN\.relireEtEnvoyer : TEXTES_PLAN\.relire/);
  assert.match(OBJECTIFS, /o\.plan === 'ancien' && <p[^>]*>\{TEXTES_PLAN\.ancien\}/);
  assert.match(OBJECTIFS, /href=\{lienDuPlan\(o\.planId\)\}/);
  assert.equal(E.lienDuPlan('p1'), '/app/coach/plan/p1/generer');
});

test('l’écran a ses trois états : les étapes (aucun), le brouillon (relire, régénérer, envoyer), l’envoyé (plus de régénération)', () => {
  for (const titre of ['Étape 1 · Ce que je sais déjà', 'À compléter', 'Étape 2 · Départ et sortie longue', 'Étape 3 · Générer']) assert.ok(ECRAN.includes(titre), titre);
  assert.match(ECRAN, /\{etat\.etat === 'aucun' && etapes\}/);
  assert.match(ECRAN, /\{brouillon && reglages && etapes\}/);
  assert.match(ECRAN, /\{etat\.etat === 'envoye' && \(/);
  for (const mot of ['TEXTES_PLAN.relire', 'TEXTES_PLAN.regenerer', 'TEXTES_PLAN.envoyer(prenom)', 'TEXTES_PLAN.reprendre', 'TEXTES_PLAN.apresEnvoi', 'TEXTES_PLAN.rienNePart']) assert.ok(ECRAN.includes(mot), mot);
  // Envoyé : ni les étapes ni « Régénérer » (le socle refuserait) ; le bloc de l'envoyé ne les contient pas.
  const envoye = ECRAN.slice(ECRAN.indexOf("{etat.etat === 'envoye' && ("), ECRAN.indexOf("{etat.etat === 'aucun' && etapes}"));
  assert.doesNotMatch(envoye, /regenerer|generer\(|etapes/);
  assert.match(E.TEXTES_PLAN.apresEnvoi, /tu le retouches là-bas, plus rien d’automatique ne le touche/);
});

test('la confirmation de l’envoi dit ce qui part : le plan entier, d’un coup, du jour de départ à la course, rien de supprimé', () => {
  const t = E.TEXTES_PLAN.confirmation('Chloé', '2027-01-11');
  assert.match(t, /plan entier part d’un coup dans le Nolio de Chloé/);
  assert.match(t, /du lundi 11 janvier 2027 à la course/);
  assert.match(t, /Rien n’est supprimé dans Nolio/);
  assert.match(t, /les séances déjà programmées restent/);
  assert.match(E.TEXTES_PLAN.confirmation('Alice', '2027-02-01'), /le Nolio d’Alice, du lundi 1er février 2027/);
  // L'envoi ne part qu'après « Oui, envoyer » : le bouton du brouillon ouvre la confirmation, il n'envoie pas.
  assert.match(ECRAN, /onClick=\{\(\) => setAConfirmer\(true\)\}[^>]*>\s*\{enCours === 'envoyer' \? 'Envoi dans Nolio…' : TEXTES_PLAN\.envoyer\(prenom\)\}/);
  assert.match(ECRAN, /<button type="button" onClick=\{envoyer\} className=\{BOUTON\}>\{TEXTES_PLAN\.confirmer\}<\/button>/);
});

test('aucun geste n’est appelé à l’affichage : générer et envoyer seulement dans leurs fonctions de clic ; la page ne fait que préparer', () => {
  assert.equal(ECRAN.match(/genererLePlan\(/g).length, 1);
  assert.equal(ECRAN.match(/envoyerLePlan\(/g).length, 1);
  assert.match(ECRAN, /async function generer\(\) \{[\s\S]*?await genererLePlan\(planId, saisie\)/);
  assert.match(ECRAN, /async function envoyer\(\) \{[\s\S]*?await envoyerLePlan\(planId\)/);
  // Ni effet ni appel au montage : préparer ne repart que d'une saisie (changer → relire) ou d'un clic.
  assert.doesNotMatch(ECRAN, /useEffect|useLayoutEffect/);
  for (const page of [PAGE, RELIRE]) assert.doesNotMatch(page, /genererLePlan|envoyerLePlan/);
  assert.match(PAGE, /await preparerLePlan\(id, saisie\)/);
  // L'écran passe par la porte du coach : il n'importe ni le socle ni l'envoi (scripts/test-plan-coaching-protection.mjs).
  for (const f of [ECRAN, PAGE, RELIRE, OBJECTIFS]) assert.doesNotMatch(f, /from '[^']*(planCoachingEnvoi|\/planCoaching|planCoachingMoteur)'/);
  // Ni la nuit ni la relance du soir ne sont appelées d'ici.
  for (const f of [ECRAN, PAGE, RELIRE]) assert.doesNotMatch(f, /plans\/actualiser|relance\/envoyer/);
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
  assert.equal(D.etatDeDemonstration('brouillon', '2026-11-16').etat, 'brouillon');
  assert.deepEqual(D.etatDeDemonstration('envoye', '2026-11-16'), { etat: 'envoye', envoi: 'fait' });
  assert.deepEqual(D.etatDeDemonstration('reprise', '2026-11-16'), { etat: 'envoye', envoi: 'en_cours' });
  assert.equal(D.etatVoulu('n-importe-quoi'), 'aucun');
  // Le plan inventé a la forme que « Relire le plan » lit (semaines[].nolio : bandeau et séances).
  const plan = D.PLAN_DE_DEMONSTRATION('2026-11-16');
  assert.equal(plan.coaching, true);
  assert.ok(plan.semaines.every((s) => s.nolio.cycle.name && s.nolio.seances.every((x) => x.nolio.name && x.nolio.date_start >= '2026-11-16' && x.nolio.duration.value > 0)));
  // Les états de démonstration ne s'ouvrent que la démonstration ouverte.
  assert.match(PAGE, /const voulu = demonstration \? etatVoulu\(\(await searchParams\)\.etat\) : 'aucun'/);
  assert.match(RELIRE, /demonstrationCoachOuverte\(\) && etatVoulu/);
});

test('la page de l’objectif renvoie un plan de coaching vers son écran ; « Relire » lit le schéma 101 ; rien n’invite le coaché à écrire au coach', () => {
  assert.match(lire('app/app/coach/plan/[id]/page.tsx'), /coaching === true\) redirect\(lienDuPlan\(id\)\)/);
  assert.match(RELIRE, /plan\.coaching !== true\) redirect\(lienDuPlan\(id\)\)/);
  assert.match(RELIRE, /n\.seances\.map/);
  for (const f of [ECRAN, PAGE, RELIRE, lire('lib/app/ecranPlanCoaching.ts')]) assert.doesNotMatch(f, /écris à ton coach|contacte ton coach|Écris-nous|échange avec/i);
});
