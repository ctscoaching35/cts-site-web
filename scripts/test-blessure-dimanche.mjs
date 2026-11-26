#!/usr/bin/env node
/**
 * LA QUESTION DE LA BLESSURE DU POINT DU DIMANCHE (décision 253 du coach, 26/11/2026 ; contrat 9.1) : posée pendant la remontée d'une blessure, quand le moteur le demande (`question_blessure`) et avec
 * l'accord de lecture ; sa réponse part au moteur dans `reponses.blessure_ressentie`. Le moteur 9.0 ne la demande pas : rien ne change. Et le prérequis de sortie longue (254) : le seuil reste celui du moteur.
 * Des cas inventés, sans réseau ni Nolio.
 *
 *   node --test scripts/test-blessure-dimanche.mjs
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
const d = await import(`${RACINE}lib/app/dimancheV9.ts`);
const questions = (q) => q.items.map((i) => i.question);

test('les textes du coach : la question et ses trois réponses', () => {
  assert.equal(d.QUESTION_BLESSURE, 'Ta blessure s’est-elle fait sentir cette semaine ?');
  assert.deepEqual(d.CHOIX_BLESSURE, ['Non', 'Un peu, et c’était passé le lendemain', 'Oui, elle gêne ou elle dure']);
});

test('le moteur dit quand la poser ; sans le champ (moteur 9.0), jamais', () => {
  assert.equal(d.blessureDemandee({ version: 'normale', question_blessure: true }), true);
  for (const r of [{ version: 'normale' }, { question_blessure: false }, { question_blessure: 'true' }, null, undefined]) assert.equal(d.blessureDemandee(r), false);
});

test('posée avec l’accord seulement, facultative, après l’arrêt ; sinon le point est celui d’avant', () => {
  const sans = d.questionnaireDuDimanche({ version: 'normale', accord: true });
  const avec = d.questionnaireDuDimanche({ version: 'normale', accord: true, blessure: true });
  const q = avec.items.find((i) => i.question === d.QUESTION_BLESSURE);
  assert.deepEqual(q, { question: d.QUESTION_BLESSURE, type: 'unique_choice', is_mandatory: false, choices: { choices: d.CHOIX_BLESSURE } });
  assert.deepEqual(questions(avec).filter((x) => x !== d.QUESTION_BLESSURE), questions(sans));
  assert.ok(questions(avec).indexOf(d.QUESTION_BLESSURE) > questions(avec).indexOf(d.QUESTION_CAUSE));
  // Sans accord : donnée de santé, jamais posée. Le premier dimanche : jamais.
  assert.deepEqual(d.questionnaireDuDimanche({ version: 'normale', blessure: true }), d.questionnaireDuDimanche({ version: 'normale' }));
  assert.ok(!questions(d.questionnaireDuDimanche({ version: 'normale', premiere: true, accord: true, blessure: true })).includes(d.QUESTION_BLESSURE));
});

test('lecture : le rang ou le libellé ; vide, rien ; illisible, dit ; sans accord, jamais lue', () => {
  const lire = (value, accord = true) => d.lireReponsesDimanche([{ question: d.QUESTION_BLESSURE, value }], { version: 'normale', accord });
  assert.deepEqual([0, 1, 2].map((i) => lire(i).reponses.blessure_ressentie), ['non', 'un_peu', 'oui']);
  assert.deepEqual(d.CHOIX_BLESSURE.map((t) => lire(t).reponses.blessure_ressentie), ['non', 'un_peu', 'oui']);
  assert.equal(lire([1]).reponses.blessure_ressentie, 'un_peu');
  for (const vide of [null, '', []]) assert.deepEqual(lire(vide), { reponses: { version: 'normale' }, illisibles: [] });
  assert.deepEqual(lire(7), { reponses: { version: 'normale' }, illisibles: ['blessure_ressentie'] });
  assert.deepEqual(lire(2, false), { reponses: { version: 'normale' }, illisibles: [] });
});

test('de bout en bout : le dimanche matin, la question vient de la réponse du moteur et de l’accord', () => {
  const ecriture = readFileSync(`${RACINE}lib/app/ecritureV9.ts`, 'utf8');
  assert.ok(ecriture.includes("questionnaireDuDimanche({ version, cles, coache, ligneEffet, accord, blessure: blessureDemandee(reponse) })"));
  // Le coaché programmé à la main n'a pas de moteur : pas de question.
  assert.ok(!/blessure/.test(readFileSync(`${RACINE}lib/app/pointALaMain.ts`, 'utf8')));
});

test('254 : le site n’écrit aucun seuil de sortie longue, il suit ceux du moteur', () => {
  for (const f of ['lib/prerequis.ts', 'lib/app/alerteCoach.ts']) {
    const code = readFileSync(`${RACINE}${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(!/\b[67]0 ?%/.test(code), `${f} : pas de seuil écrit en dur`);
  }
});
