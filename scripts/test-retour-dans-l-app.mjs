/** Arrivé dans le questionnaire du plan depuis l'app, les retours restent dans l'app (coach, 22/12/2026). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('chaque entrée de l’app vers le plan dit d’où elle vient', () => {
  for (const p of ['app/app/sans-plan/page.tsx', 'app/app/aller-plus-loin/page.tsx', 'app/app/objectif/nouveau/page.tsx']) {
    assert.match(lire(p), /\/plan\?depuis=app/, p);
  }
});

test('le questionnaire ramène alors à l’app', () => {
  assert.match(lire('app/plan/page.tsx'), /depuisApp=\{depuisApp\}/);
  assert.match(lire('components/plan/QuestionnairePlan.tsx'), /depuisApp \? 'Retour à l’app' : 'Retour au site'/);
});
