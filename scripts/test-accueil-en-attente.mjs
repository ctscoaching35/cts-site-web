import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Coach, 06/12/2026 : « Aucune course à venir » à côté de « 1 course à venir » se contredisait (la seule course était « pas prise »).
test('l’accueil ne dit jamais « Aucune course à venir » quand le résumé en compte une', () => {
  const src = readFileSync(new URL('../components/app/AccueilCompte.tsx', import.meta.url), 'utf8');
  assert.match(src, /const enAttente = !pro && aVenir\(courses, jour\)\.length > 0;/);
  assert.match(src, /enAttente \? 'Pas de course en vue'/);
  assert.ok(src.indexOf("enAttente ? 'Pas de course en vue'") < src.indexOf("'Rien à l’horizon pour l’instant'"), 'le cas « en attente » passe avant');
});

test('un coaché n’a pas l’encart « Aller plus loin » (coaching, plans) sur son accueil (coach, 07/12/2026)', () => {
  const src = readFileSync(new URL('../components/app/AccueilCompte.tsx', import.meta.url), 'utf8');
  assert.match(src, /\{!coache && !acheteur && <PlaceFixe planOuvert=\{planOuvert\} prixDes=\{prixDes\} \/>\}/);
  const page = readFileSync(new URL('../app/app/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /coache=\{Boolean\(acces\.coache\)\}/);
});
