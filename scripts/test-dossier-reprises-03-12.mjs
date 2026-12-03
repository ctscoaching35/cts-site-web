#!/usr/bin/env node
/**
 * Les reprises du dossier commun du 03/12/2026 (OK du coach) : l'adresse en minuscules quand on vérifie le code (comme à l'envoi),
 * le compte du coaché gardé dans l'historique de son dossier, « À contacter » (sa réponse du dimanche, son silence) dans
 * « Mes athlètes ». Des athlètes fictifs, sans réseau.
 *
 *   node --test scripts/test-dossier-reprises-03-12.mjs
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
const charge = (f) => import(pathToFileURL(`${RACINE}lib/app/${f}.ts`).href);
const { unMot, attendLeCoach } = await charge('unMot');
const { lireLesMots } = await charge('motsDesCoaches');
const source = (f) => readFileSync(`${RACINE}${f}`, 'utf8');

const BASE = { id: 'a1', nolio: true, accord: true, aLaMain: false, objectif: { plan_id: 'p1', demarre: true, prevu: null, partie: true }, points: [], manque: null, gesteDuManque: null, test: null, sansReponse: false };
const P = (genre, niveau, href = '/ici') => ({ genre, niveau, href, externe: false });

test('le code se vérifie avec l\'adresse en minuscules, sans les espaces du code', () => {
  for (const f of ['components/app/FormulaireMeConnecter.tsx', 'components/app/FormulaireConnexion.tsx']) {
    const s = source(f);
    assert.match(s, /verifyOtp\(\{ email: email\.trim\(\)\.toLowerCase\(\), token: code\.replace\(\/\\s\/g, ''\)/, f);
    assert.ok(!s.includes('email: email.trim(),'), f);
  }
  assert.match(source('lib/app/actionsGratuit.ts'), /trim\(\)\.toLowerCase\(\)/, 'l’envoi, déjà en minuscules');
});

test('le profil modifié par le coaché garde son compte dans l\'historique du dossier', () => {
  assert.match(source('lib/app/actionsObjectifs.ts'), /modifierDossier\(clientService\(\), fiche\.id, 'profil', lu\.profil, 'athlete', fiche\.compteId\)/);
});

test('« À contacter » : après la santé dite par Nolio, avant tout le reste ; il attend le coach et ouvre sa page', () => {
  const m = unMot({ ...BASE, aContacter: 'fatigue déclarée le 06/12' });
  assert.deepEqual(m, { mot: 'À contacter', href: '/app/coach/athlete/a1', ton: 'warn', rang: 3 });
  assert.ok(attendLeCoach(m));
  assert.equal(unMot({ ...BASE, aContacter: 'x', points: [P('arret', 'sante')] }).mot, 'Arrêt signalé');
  assert.equal(unMot({ ...BASE, aContacter: 'x', points: [P('hooper', 'sante')] }).mot, 'Signal à regarder');
  assert.equal(unMot({ ...BASE, aContacter: 'x', nolio: false, points: [P('semaine', 'bloque')] }).mot, 'À contacter');
  assert.equal(unMot({ ...BASE, aContacter: 'x', aLaMain: true }).mot, 'À contacter', 'même programmé à la main');
  assert.equal(unMot({ ...BASE, aContacter: null }).mot, 'Partie');
});

test('« Mes athlètes » lit la réponse du dimanche de son dossier ; sans cette lecture, la ligne dit le reste', async () => {
  const ligne = (id, nom) => ({ id, nom, groupe: 6, points: [], a: { nolio: true, accord: true, coache: true, aLaMain: false, objectif: null } });
  const requete = (data) => { const q = { select: () => q, eq: () => q, in: () => q, gte: () => q, then: (oui, non) => Promise.resolve({ data, error: null }).then(oui, non) }; return q; };
  const dossier = [{ id: 'a', mode: 'coaching', nolio_athlete_id: null, cree_le: '2026-12-01', semaine_reponse: { le: '2026-12-06', fatigue: true } }, { id: 'b', mode: 'coaching', nolio_athlete_id: null, cree_le: '2026-12-01', semaine_reponse: null }];
  const service = (avecDossier) => ({ from: () => { const q = requete([]); q.select = (cols) => (cols.includes('semaine_reponse') ? requete(avecDossier ? dossier : null) : q); return q; } });
  const mots = await lireLesMots(service(true), 'coach-1', [ligne('a', 'Ana Essai'), ligne('b', 'Bao Essai')], '2026-12-07');
  assert.equal(mots[0].un.mot, 'À contacter');
  assert.notEqual(mots[1].un.mot, 'À contacter', 'sans signal');
  const sans = await lireLesMots(service(false), 'coach-1', [ligne('a', 'Ana Essai')], '2026-12-07');
  assert.notEqual(sans[0].un.mot, 'À contacter');
  // Un acheteur de plan : rien (signauxAContacter, mode « plan »).
  dossier[0].mode = 'plan';
  assert.notEqual((await lireLesMots(service(true), 'coach-1', [ligne('a', 'Ana Essai')], '2026-12-07'))[0].un.mot, 'À contacter');
});
