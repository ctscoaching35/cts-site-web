#!/usr/bin/env node
/**
 * Décision 361 du coach (03/12/2026) : ses séances remontent toutes dans Nolio, rien de remonté = il ne court pas. Une douleur, une
 * blessure ou une maladie dite une semaine où il court (`signaler`) est rangée dans le dossier sans sa cause et devient « À contacter ».
 * Des réponses fictives, sans réseau.
 *
 *   node --test scripts/test-dimanche-361.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const { semaineReponse } = await import('../lib/app/dossier.ts');
const { signauxDuDimanche } = await import('../lib/app/identiteAthlete.ts');

test('361 : « signaler » est rangé dans le dossier (sans la cause) et devient « À contacter »', () => {
  const r = semaineReponse('2026-12-06', { jours: ['mardi'], signale: true });
  assert.deepEqual(r, { le: '2026-12-06', jours: ['mardi'], signale: true });
  assert.ok(!('cause' in r), 'la cause, donnée de santé, ne va pas au dossier');
  assert.deepEqual(signauxDuDimanche(r).map((x) => x.cle), ['signale']);
  assert.match(signauxDuDimanche(r)[0].texte, /^douleur ou maladie signalée le /);
  assert.deepEqual(semaineReponse('2026-12-06', { jours: ['mardi'], signale: false }), { le: '2026-12-06', jours: ['mardi'] }, 'rien de signalé : rien de rangé');
  assert.deepEqual(signauxDuDimanche(semaineReponse('2026-12-06', { jours: ['mardi'] })), []);
});

test('361 : la réponse du dimanche passe `signaler` au dossier', () => {
  const dossier = readFileSync(`${RACINE}lib/app/dossier.ts`, 'utf8');
  assert.match(dossier, /feu_vert: reponses\.feu_vert, signale: reponses\.signaler \}\), 'dimanche'\)/);
});
