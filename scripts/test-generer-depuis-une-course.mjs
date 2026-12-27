// « Générer son plan » depuis une course à venir, et le ménage de l'écriture semaine par semaine (coach, 25/12/2026) : par les sources, comme les autres contrôles d'écran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const RACINE = new URL('..', import.meta.url).pathname;
const source = (f) => readFileSync(`${RACINE}${f}`, 'utf8');
const ACTION = source('lib/app/actionsObjectifDeCourse.ts');

test('l’objectif se crée au clic seulement, et recliquer le rouvre', () => {
  assert.match(source('components/app/coach/GenererSonPlan.tsx'), /<form action=\{action\}[^>]*>[\s\S]*<button type="submit" disabled=\{enCours \|\| incomplet\}/);
  assert.doesNotMatch(source('app/app/coach/athlete/[id]/page.tsx'), /ouvrirLePlanDeLaCourse/, 'la page ne l’appelle pas à l’affichage');
  assert.match(ACTION, /if \(deja\) redirect\(lienDuPlan\(String\(deja\.id\)\)\);/);
  assert.ok(ACTION.indexOf('if (deja)') < ACTION.indexOf('envoyerAuFormulaire({'));
});

test('l’objectif est celui du questionnaire, donc visible dans l’app du coaché avec sa fiche ; ce qui manque se demande', () => {
  assert.match(source('lib/app/objectifParLeFormulaire.ts'), /await import\('@\/app\/app\/coach\/athletes\/route'\)/);
  assert.doesNotMatch(ACTION, /SCHEMA_COACHING|\.insert\(/, 'aucune ligne à part, que son app ignorerait');
  assert.match(ACTION, /const \{ gpx: _gpx, \.\.\.reponses \} =/);
  assert.match(ACTION, /formulaire: `\/app\/coach\/nouveau\?athlete=/);
});

test('la trace et la course corrigée sur l’écran du plan vont aussi à sa fiche de course', () => {
  const a = source('lib/app/actionsPlanCoaching.ts');
  assert.match(a, /await ajouterTraceObjectif\(planId, null, form\)/);
  assert.match(a, /await suivreLaCourseCorrigee\(planId, l\.plan, courseDeLObjectif\(l\.plan\), coach, saisie\)/);
  assert.doesNotMatch(a.split('export async function preparerLePlan')[1].split('export async function genererLePlan')[0], /suivreLaCourse|ajouterTrace/, 'rien à l’affichage');
});

test('les départs automatiques respectent la pause, comme le passage du dimanche', () => {
  assert.match(source('lib/app/ecriture.ts'), /async function departsDuJour\(budgetMs = 120_000\): Promise<Compte\[\]> \{\n[^\n]*\n\s*if \(coachesEnPause\(\)\) return \[\];/);
});

test('la sortie longue part de la minimale, sans la sortie lue dans Nolio (coach, 27/12)', () => {
  assert.doesNotMatch(source('components/app/coach/GenererLePlan.tsx'), /volume|sortieLue|lue dans Nolio/i);
  assert.doesNotMatch(source('app/app/coach/plan/[id]/generer/page.tsx'), /chargeDepuisNolio/);
  assert.doesNotMatch(source('lib/app/messageAccord.ts').split('export const MESSAGE_ACCORD')[1], /chaque dimanche|écrire tes séances/);
});

test('ce qui manque à une course se saisit sur sa carte, sans long questionnaire', () => {
  assert.match(source('app/app/coach/athlete/[id]/page.tsx'), /manque=\{\[\.\.\.\(c\.distance_km/);
  for (const cle of ['distance_km', 'dplus_m', 'chrono']) assert.match(ACTION, new RegExp(`saisi\\('${cle}', course\\.`));
});

test('profil connu : plus de long questionnaire pour une course, ni à la création ni à la modification', () => {
  assert.match(ACTION, /if \(!suite\?\.profilConnu\) return \{ message, formulaire: `\/app\/coach\/nouveau/);
  assert.match(source('app/app/coach/nouveau/page.tsx'), /if \(v9 && suite && court && !demande && r\.discipline !== 'route'\) \{\s*redirect\(/);
  assert.doesNotMatch(source('app/app/coach/plan/[id]/page.tsx'), /coach\/nouveau/);
});

test('la course part toujours avec son format, déduit de sa distance', () => {
  assert.match(source('lib/app/objectifParLeFormulaire.ts'), /intake\.format \? intake : \{ \.\.\.intake, format: await formatDeLaCourse\(intake\.distance_km\) \}/);
});
