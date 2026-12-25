// « Générer son plan » depuis une course à venir, et le ménage de l'écriture semaine par semaine (coach, 25/12/2026) : par les sources, comme les autres contrôles d'écran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const RACINE = new URL('..', import.meta.url).pathname;
const source = (f) => readFileSync(`${RACINE}${f}`, 'utf8');
const ACTION = source('lib/app/actionsObjectifDeCourse.ts');

test('l’objectif se crée au clic seulement, sans l’ancien moteur, et recliquer le rouvre', () => {
  assert.match(source('components/app/coach/GenererSonPlan.tsx'), /<form action=\{action\}>\s*<button type="submit" disabled=\{enCours\}/);
  assert.doesNotMatch(source('app/app/coach/athlete/[id]/page.tsx'), /ouvrirLePlanDeLaCourse/, 'la page ne l’appelle pas à l’affichage');
  assert.doesNotMatch(ACTION, /\/v1\/|API_URL|appelNolio/);
  assert.match(ACTION, /if \(deja\) redirect\(lienDuPlan\(String\(deja\.id\)\)\);/);
  assert.ok(ACTION.indexOf('if (deja)') < ACTION.indexOf(".from('plans').insert("));
});

test('la ligne créée reste hors de l’app de l’athlète et des passages automatiques, sans la trace d’une autre course', () => {
  assert.match(ACTION, /schema: SCHEMA_COACHING, donnees/);
  assert.match(ACTION, /coaching: true/);
  assert.match(ACTION, /const \{ gpx: _gpx, \.\.\.reponses \} = reponsesSansLaCourse/);
});

test('les départs automatiques respectent la pause, comme le passage du dimanche', () => {
  assert.match(source('lib/app/ecriture.ts'), /async function departsDuJour\(budgetMs = 120_000\): Promise<Compte\[\]> \{\n[^\n]*\n\s*if \(coachesEnPause\(\)\) return \[\];/);
});

test('la sortie longue se préremplit avec la sortie lue, jamais sous la minimale, et le dit', () => {
  const e = source('lib/app/ecranPlanCoaching.ts');
  assert.match(e, /export const slDeDepart/);
  assert.match(e, /est sous la minimale : je te propose la minimale/);
  assert.doesNotMatch(source('components/app/coach/GenererLePlan.tsx'), /volume/i);
  assert.doesNotMatch(source('lib/app/messageAccord.ts').split('export const MESSAGE_ACCORD')[1], /chaque dimanche|écrire tes séances/);
});
