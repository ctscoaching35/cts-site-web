// L'installation de l'app (coach, 07/12/2026) : le bouton ou le geste de l'appareil, dans le compte et depuis l'accueil de la nouvelle app.
//   node --test scripts/test-installer-app.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('la page Compte de la nouvelle app porte la carte « Installer l’app », avec son ancre', () => {
  const c = lire('app/app/compte/page.tsx');
  assert.equal((c.match(/<Installation titre="Installer l’app" \/>/g) || []).length, 2, 'l’ancienne et la nouvelle app');
  assert.match(lire('components/app/Installation.tsx'), /id="installer"/);
});

test('l’accueil d’un compte mène à cette carte', () => {
  const a = lire('components/app/AccueilCompte.tsx');
  assert.match(a, /#installer/);
  assert.match(a, /Sur ton téléphone ou ton ordinateur/);
});
