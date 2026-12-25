#!/usr/bin/env node
/**
 * LE RETOUR DU PAIEMENT (25/12) : un merci, l'e-mail et l'invitation Nolio avant d'ouvrir l'app ; sans invitation à
 * échanger sur le plan.
 *
 *   node --test scripts/test-merci-achat.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { boutonMerci, lignesMerci, SOUS_MERCI, TITRE_MERCI } from '../lib/app/merciAchat.ts';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('le merci dit l’e-mail, et Nolio quand des séances y vont ; aucune invitation à écrire', () => {
  const avec = lignesMerci(true).join(' ');
  assert.match(TITRE_MERCI, /Merci/);
  assert.match(avec, /e-mail de confirmation/);
  assert.match(avec, /invitation par e-mail : accepte-la/);
  assert.doesNotMatch(lignesMerci(false).join(' '), /Nolio/);
  assert.doesNotMatch(`${TITRE_MERCI} ${SOUS_MERCI} ${avec}`, /écris|réponds|contacte|vous /i);
});

test('le bouton dit où il mène', () => {
  assert.equal(boutonMerci('/app/plan'), 'Ouvrir mon app');
  assert.equal(boutonMerci('/app/connexion?achat=1'), 'Me connecter');
});

test('la page de retour n’enchaîne plus seule sur l’app : le merci, puis le bouton', () => {
  const src = lire('components/plan/FinalisationAchat.tsx');
  assert.match(src, /setRange\(r\);/);
  assert.match(src, /onClick=\{\(\) => router\.replace\(range\.destination\)\}/);
  assert.equal(src.match(/router\.replace/g).length, 1);
  assert.match(lire('lib/app/actionsAchat.ts'), /destination: '\/app\/connexion\?achat=1', nolio: aInviter/);
});
