#!/usr/bin/env node
/**
 * LA POLITIQUE DE CONFIDENTIALITÉ DIT « SÉANCE TENUE ? » (phrases validées par le coach le 26/11/2026) : au coaché, sous la 9.x. L'acheteur d'un plan figé ne la lit plus (19/12/2026) : rien de réalisé n'est lu.
 *
 *   node --test scripts/test-confidentialite-seance-tenue.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const page = readFileSync(`${RACINE}app/confidentialite/page.tsx`, 'utf8').replace(/\s+/g, ' ');
const PHRASE = "{v9 ? ' ta réponse à « Séance tenue ? » après chaque séance,' : ''}";

test('le coaché la lit à sa place, parmi ce qui est consulté ; l’acheteur d’un plan figé, jamais', () => {
  assert.ok(page.includes(`avec ton effort ressenti, tes sensations,${PHRASE}{' '} tes commentaires et ton questionnaire Hooper ;`), 'coaché');
  assert.equal(page.split(PHRASE).length - 1, 1, 'nulle part ailleurs');
  assert.ok(page.includes('Nous ne lisons ni tes séances réalisées, ni ton ressenti, ni ton Hooper.'), 'l’acheteur');
});
