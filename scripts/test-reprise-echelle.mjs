#!/usr/bin/env node
/**
 * LA REPRISE APRÈS UNE BLESSURE EN ÉCHELLE, DANS LE POINT DU DIMANCHE (décision 276 du coach, 27/11/2026 ; contrat 9.1 ; elle remplace la question de la 253) : le feu vert (posé sous condition tant que le moteur ne
 * connaît pas la cause) et la question de fin de semaine, avec l'accord de lecture seulement ; leurs réponses partent au moteur dans `reponses.feu_vert` et `reponses.reprise_douleur`. Le moteur 9.0 ne rend pas ces
 * champs : rien ne change. Et le prérequis de sortie longue (254) : le seuil reste celui du moteur. Des cas inventés, sans réseau ni Nolio.
 *
 *   node --test scripts/test-reprise-echelle.mjs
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

const BLESSE = d.CHOIX_CAUSE.findIndex((c) => /blessure/i.test(c));
const repris = (o = {}) => ({ feuVert: false, douleur: false, ...o });

test('les textes du coach, ceux du contrat', () => {
  assert.equal(d.QUESTION_FEU_VERT, 'Peux-tu reprendre la course la semaine prochaine ? Si tu as vu un professionnel de santé, avec son accord.');
  assert.deepEqual(d.CHOIX_FEU_VERT, ['Oui', 'Pas encore']);
  assert.equal(d.QUESTION_REPRISE, 'Cette semaine de reprise, comment ça s’est passé ?');
  assert.deepEqual(d.CHOIX_REPRISE, ['Aucune douleur, je peux en faire plus', 'Encore un peu de douleur, je ne me vois pas augmenter', 'Trop de douleur, je ne cours pas pour le moment']);
  assert.equal(d.QUESTION_FEU_VERT_SI_BLESSURE, 'Si tu as arrêté pour une blessure : peux-tu reprendre la course la semaine prochaine ? Si tu as vu un professionnel de santé, avec son accord.');
});

test('sous le 9.0, qui ne rend pas les champs, rien ne change', () => {
  for (const r of [{ version: 'normale' }, { question_blessure: true }, null, undefined]) assert.equal(d.repriseDemandee(r), null);
  assert.deepEqual(d.repriseDemandee({ question_feu_vert: false, question_reprise_douleur: false }), repris());
  assert.deepEqual(d.repriseDemandee({ question_feu_vert: true, question_reprise_douleur: true }), repris({ feuVert: true, douleur: true }));
});

test('posées avec l’accord seulement, facultatives ; sous condition tant que la semaine n’est pas sans course', () => {
  // 361 : un arrêt ne se dit plus que dans la version « aucune séance vue » : le feu vert « si tu as arrêté pour une blessure » n'est posé que là, après le pourquoi.
  const sansSeance = (o) => d.questionnaireDuDimanche({ version: 'aucune_seance_vue', accord: true, ...o });
  const avantA = questions(sansSeance({}));
  const sousA = sansSeance({ reprise: repris() });
  assert.deepEqual(questions(sousA).filter((q) => !avantA.includes(q)), [d.QUESTION_FEU_VERT_SI_BLESSURE]);
  assert.equal(questions(sousA).indexOf(d.QUESTION_FEU_VERT_SI_BLESSURE), questions(sousA).indexOf(d.QUESTION_POURQUOI) + 1);
  const point = (o) => d.questionnaireDuDimanche({ version: 'normale', accord: true, ...o });
  const avant = questions(point({}));
  assert.deepEqual(questions(point({ reprise: repris() })).filter((q) => !avant.includes(q)), [], 'en normale, pas de feu vert sous condition : il court');
  assert.deepEqual(questions(point({ reprise: repris({ feuVert: true }) })).filter((q) => !avant.includes(q)), [d.QUESTION_FEU_VERT]);
  const echelle = point({ reprise: repris({ douleur: true }) });
  assert.deepEqual(questions(echelle).filter((q) => !avant.includes(q)), [d.QUESTION_REPRISE]);
  assert.ok(echelle.items.filter((i) => !avant.includes(i.question)).every((i) => i.is_mandatory === false));
  const tout = repris({ feuVert: true, douleur: true });
  assert.deepEqual(d.questionnaireDuDimanche({ version: 'normale', reprise: tout }), d.questionnaireDuDimanche({ version: 'normale' }), 'sans accord : jamais');
  assert.ok(!questions(point({ premiere: true, reprise: tout })).some((q) => q === d.QUESTION_FEU_VERT || q === d.QUESTION_REPRISE));
});

test('lecture : le feu vert, sous condition seulement pour une blessure dite ; la reprise ; sans accord, rien', () => {
  const lire = (items, accord = true) => d.lireReponsesDimanche(items, { version: 'normale', accord }).reponses;
  assert.equal(lire([{ question: d.QUESTION_FEU_VERT, value: 0 }]).feu_vert, 'oui');
  assert.equal(lire([{ question: d.QUESTION_FEU_VERT, value: 'Pas encore' }]).feu_vert, 'pas_encore');
  const arret = { question: d.QUESTION_ARRET, value: 2 };
  const sous = { question: d.QUESTION_FEU_VERT_SI_BLESSURE, value: 0 };
  assert.equal(lire([arret, { question: d.QUESTION_CAUSE, value: BLESSE }, sous]).feu_vert, 'oui');
  for (const autre of [[sous], [arret, { question: d.QUESTION_CAUSE, value: (BLESSE + 1) % d.CHOIX_CAUSE.length }, sous], [{ question: d.QUESTION_ARRET, value: 0 }, { question: d.QUESTION_CAUSE, value: BLESSE }, sous]]) {
    assert.equal(lire(autre).feu_vert, undefined);
  }
  assert.deepEqual([0, 1, 2].map((v) => lire([{ question: d.QUESTION_REPRISE, value: v }]).reprise_douleur), ['aucune', 'un_peu', 'trop']);
  assert.deepEqual(lire([{ question: d.QUESTION_FEU_VERT, value: 0 }, { question: d.QUESTION_REPRISE, value: 2 }], false), { version: 'normale' });
});

test('de bout en bout : le dimanche matin, les questions viennent de la réponse du moteur et de l’accord', () => {
  const ecriture = readFileSync(`${RACINE}lib/app/ecritureV9.ts`, 'utf8');
  assert.ok(ecriture.includes('questionnaireDuDimanche({ version, cles, coache, ligneEffet, accord, reprise: repriseDemandee(reponse) })'));
  // Le coaché programmé à la main n'a pas de moteur : pas de question.
  assert.ok(!/reprise/.test(readFileSync(`${RACINE}lib/app/pointALaMain.ts`, 'utf8')));
});

test('254 : le site n’écrit aucun seuil de sortie longue, il suit ceux du moteur', () => {
  for (const f of ['lib/prerequis.ts', 'lib/app/alerteCoach.ts']) {
    const code = readFileSync(`${RACINE}${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(!/\b[67]0 ?%/.test(code), `${f} : pas de seuil écrit en dur`);
  }
});

test('la politique de confidentialité dit les deux questions de la reprise, sous la 9.x, la phrase validée par le coach', () => {
  const page = readFileSync(`${RACINE}app/confidentialite/page.tsx`, 'utf8').replace(/\s+/g, ' ');
  const phrase = 'Après un arrêt pour blessure, ton point du dimanche te demande aussi si tu peux reprendre et, pendant la reprise, si tu as eu mal : ce sont des données de santé, posées et lues seulement avec ton accord de lecture, pour régler ta reprise.';
  assert.equal(page.split(phrase).length, 2, 'une fois');
  const bloc = page.slice(page.lastIndexOf('{v9 && (', page.indexOf(phrase)), page.indexOf(phrase));
  assert.ok(bloc.includes('La cause est une donnée de santé') && !bloc.includes(')}</') && !bloc.includes('</li>'), 'dans le même point, sous la 9.x');
});
