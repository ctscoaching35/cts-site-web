/**
 * La traduction des exercices du renfo (nom → identifiant Nolio) descend dans TOUS les blocs : circuits (superset, for_time, emom,
 * amrap) et blocs répétés (repeat). Avant le 22/12/2026 seuls les superset l'étaient : Nolio refusait (400) chaque renfo avec un WOD
 * ou un bloc répété (premier plan de coaching envoyé, « Nolio a refusé la séance du 2026-12-30 »).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (/^\.{1,2}\//.test(spec) && !/\.\w+$/.test(spec)) return next(`${spec}.ts`, ctx); throw e; } } });
const { monterLesNoeuds } = await import(new URL('../lib/app/renfoMonterPur.ts', import.meta.url).href);

const IDS = { Squat: 'e1', 'Relevé de bassin': 'e2', 'Extension mollets': 'e3', Pogojump: 'e4', Planche: 'e5' };
const idDe = (nom) => IDS[nom];
const ex = (nom) => ({ kind: 'exercise', exercice_nom: nom, sets: [{ reps: 10, rest: { value: 30 } }] });
const sansNom = (o) => JSON.stringify(o).includes('exercice_nom');

test('un superset, un for_time, un emom et un repeat : tous les exercices reçoivent leur identifiant', () => {
  const workout = [
    { kind: 'superset', exercises: [ex('Squat'), ex('Pogojump')] },
    { kind: 'step', intensity: 'work' },
    { kind: 'for_time', name: 'WOD 21-15-9', exercises: [ex('Squat'), ex('Relevé de bassin'), ex('Extension mollets')] },
    { kind: 'emom', exercises: [ex('Planche')] },
    { kind: 'repeat', repeats: 3, steps: [ex('Squat'), { kind: 'step', intensity: 'rest' }] },
  ];
  const sortie = monterLesNoeuds(workout, idDe);
  assert.equal(sansNom(sortie), false, 'aucun exercice_nom ne doit rester');
  assert.equal(sortie[0].exercises[1].exercise, 'e4');
  assert.deepEqual(sortie[2].exercises.map((e) => e.exercise), ['e1', 'e2', 'e3']);
  assert.equal(sortie[3].exercises[0].exercise, 'e5');
  assert.equal(sortie[4].steps[0].exercise, 'e1');
  assert.equal(sortie[4].steps[1].kind, 'step');
});

test('un exercice absent dans un circuit arrête avant l’envoi, avec son nom', () => {
  const circuit = [{ kind: 'for_time', exercises: [ex('Squat'), ex('Rebonds sur une jambe')] }];
  assert.throws(() => monterLesNoeuds(circuit, idDe), /Rebonds sur une jambe.*absent de ta bibliothèque Nolio/);
  assert.throws(() => monterLesNoeuds([{ kind: 'superset', exercises: [ex('Inconnu')] }], idDe), /Inconnu/);
});

test('un exercice absent hors circuit part en étape décrite ; dans un repeat hors circuit aussi', () => {
  const sortie = monterLesNoeuds([ex('Inconnu'), { kind: 'repeat', steps: [ex('Autre')] }], idDe);
  assert.equal(sortie[0].kind, 'step');
  assert.match(sortie[0].comment, /Inconnu : 1 × 10/);
  assert.equal(sortie[1].steps[0].kind, 'step');
});
