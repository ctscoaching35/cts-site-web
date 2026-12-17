import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const RACINE = new URL('../', import.meta.url).pathname;
const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');

// Coach, 17/12/2026 : une page « Le coaching CTS », qui ne parle d'aucun plan à vendre ; un coaché (déjà suivi) n'y a plus accès ni lien.
test('« Le coaching CTS » : un coaché est renvoyé à son accueil, le bouton mène au questionnaire, les textes viennent du site', () => {
  const page = lire('app/app/le-coaching/page.tsx');
  assert.match(page, /if \(acces\.coache\) redirect\('\/app'\)/);
  assert.match(page, /href="\/app\/coaching"/);
  assert.match(page, /from '@\/lib\/content'/);
  assert.doesNotMatch(page, /Choisir un plan|Construire mon plan/);
});

test('les liens vers « Le coaching CTS » : encart, compte (hors coachés), « Aller plus loin », accueil du visiteur', () => {
  assert.match(lire('components/app/AllerPlusLoin.tsx'), /href="\/app\/le-coaching"/);
  assert.match(lire('app/app/compte/page.tsx'), /!acces\.coache && \([\s\S]*href="\/app\/le-coaching"/);
  const plus = lire('app/app/aller-plus-loin/page.tsx');
  assert.match(plus, /if \(acces\.coache\) redirect\('\/app'\)/);
  assert.match(plus, /href="\/app\/le-coaching"/);
  assert.match(lire('components/app/habillage/PlaceFixe.tsx'), /href="\/app\/le-coaching"/);
});
