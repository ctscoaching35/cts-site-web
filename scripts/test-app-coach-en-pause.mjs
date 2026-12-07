// L'app coach pendant la pause du coaching (coach, 07/12/2026 : « tout voir en un coup d'œil ») : le menu réduit, un nom et son prochain objectif.
//   node --test scripts/test-app-coach-en-pause.mjs
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { prochainParAthlete } = await import('../lib/app/prochainObjectifPur.ts');
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('le prochain objectif de chacun : le plus proche à venir, d’où qu’il vienne ; rien de passé', () => {
  const p = prochainParAthlete([
    { athlete: 'a', nom: 'Trail des Collines', date: '2027-01-10' }, { athlete: 'a', nom: 'Semi de la Rade', date: '2027-03-14' },
    { athlete: 'a', nom: 'Course passée', date: '2026-11-01' }, { athlete: 'b', nom: 'Course passée', date: '2026-11-01' },
  ], '2026-12-07');
  assert.equal(p.get('a').nom, 'Trail des Collines');
  assert.equal(p.has('b'), false);
});

test('la liste : le nom et l’objectif seulement ; ni mot d’attente, ni « à la main », ni saison de fond', () => {
  const l = lire('components/app/ListeDesAthletes.tsx');
  assert.doesNotMatch(l, /aLaMain|Saison de fond|Rien à faire|un\.mot/);
  assert.match(lire('app/app/coach/page.tsx'), /\{pause && <ListeDesAthletes /);
});

test('le menu, en pause : « Mes athlètes » (et « Demandes », posé à part)', () => {
  assert.match(lire('components/app/CadreCoach.tsx'), /coachesEnPause\(\) \? liens\.filter\(\(\[cle\]\) => cle === 'athletes'\) : liens/);
});
