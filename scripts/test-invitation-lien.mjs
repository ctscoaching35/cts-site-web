// Le lien de l'invitation d'un coaché : droit à la connexion, pas à l'accueil visiteur (07/12/2026).
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('le bouton de l’e-mail d’invitation ouvre « Me connecter »', () => {
  const s = readFileSync(new URL('../lib/app/espaceAthlete.ts', import.meta.url), 'utf8');
  assert.match(s, /const lienApp = `\$\{site\.url\}\/app\/me-connecter`;/);
});
