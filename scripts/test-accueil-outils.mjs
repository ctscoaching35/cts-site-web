// Les quatre outils de l'accueil (coach, 07/12/2026) : le profil s'ouvre sur sa page principale, « Comprendre ma course » sur la
// prochaine course, pas sur le même calendrier que l'outil d'à côté.
//   node --test scripts/test-accueil-outils.mjs
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const lire = (f) => readFileSync(new URL(`../components/app/${f}`, import.meta.url), 'utf8');

test('la carte d’identité de coureur mène à la page du profil, jamais droit au formulaire', () => {
  for (const f of ['AccueilCompte.tsx', 'AccueilGratuit.tsx']) {
    assert.match(lire(f), /href="\/app\/profil"[^>]*titre="Ma carte d’identité de coureur"/);
    assert.doesNotMatch(lire(f), /profil\?test=1[^>]*titre="Ma carte/);
  }
});

test('« Comprendre ma course » ouvre la prochaine course ; sans course à venir, les fiches ou l’import de la trace', () => {
  assert.match(lire('AccueilCompte.tsx'), /href=\{pro \? saPage : dossiers \? calendrier : '\/app\/courses\/nouvelle'\}[^>]*titre="Comprendre ma course"/);
});
