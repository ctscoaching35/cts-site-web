#!/usr/bin/env node
/**
 * « MON COMPTE » D'UN ACHETEUR (25/12) : il passe par la branche de l'app gratuite (son plan figé n'est pas lu par les
 * écrans d'avant), qui disait « Compte gratuit » et lui proposait le coaching.
 *
 *   node --test scripts/test-compte-acheteur.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const src = readFileSync(new URL('../app/app/compte/page.tsx', import.meta.url), 'utf8');

test('l’acheteur est reconnu à son plan acheté, jamais en démonstration ni pour un coaché', () => {
  assert.match(src, /const acheteur = !demoGratuite && !acces\.coache && await aUnPlanAchete\(\);/);
});

test('son compte dit sa préparation et mène à « Ton plan » ; un compte gratuit ne change pas', () => {
  assert.match(src, /acheteur \? 'PRÉPARATION CTS' : acces\.coache \? 'Compte coaché' : 'Compte gratuit'/);
  assert.match(src, /\{acheteur && \(\s*<nav[\s\S]{0,120}<Link href="\/app\/plan">/);
});

test('pas de coaching proposé à un acheteur ; la suppression lui dit ce qu’elle fait', () => {
  assert.match(src, /\{!acheteur && !acces\.coache && \(\s*<>\s*<TitreSection titre="Le coaching" \/>/);
  assert.match(src, /<Suppression acheteur=\{acheteur\} \/>/);
});
