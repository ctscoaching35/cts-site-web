// Les achats du paiement de test (« test_… ») sont hors des Chiffres du coach, comme ceux qu'il simule lui-même (« coach_… ») : 21/12/2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (p) => readFileSync(p, 'utf8');

test('les ventes, les acheteurs et les mesures du mois écartent les achats « coach_ » et « test_ »', () => {
  const acheteurs = lire('lib/app/acheteurs.ts');
  assert.match(acheteurs, /\.or\('stripe_session\.like\.coach\\\\_%,stripe_session\.like\.test\\\\_%'\)/);
  assert.match(acheteurs, /\.not\('stripe_session', 'like', 'coach\\\\_%'\)\.not\('stripe_session', 'like', 'test\\\\_%'\)/);
  assert.match(lire('lib/app/mesure.ts'), /\.not\('stripe_session', 'like', 'coach\\\\_%'\)\.not\('stripe_session', 'like', 'test\\\\_%'\)/);
});
