#!/usr/bin/env node
/**
 * « TON POINT DU DIMANCHE » POUR TOUS LES COACHÉS (le coach, 30/11/2026 : des coachés n'ont rien reçu le 29/11) : un coaché en automatique que son plan n'a pas servi le reçoit par le filet. Fiches inventées, sans
 * réseau, base ni Nolio.
 *
 *   node --test scripts/test-point-pour-tous.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const FAUX = {
  '/lib/app/nolio.ts': `export const appelNolio = async (m, c, corps) => { globalThis.__envois.push(corps.athletes?.[0]); return { statut: 201, corps: { id: 'q' + globalThis.__envois.length } }; }; export const refusNolio = () => 'refus';
export const moiNolio = async () => ({ id: 'usr_coach' }); export const listeNolio = async () => []; export const nolioConfigure = () => true;`,
  '/lib/app/coaching.ts': 'export const destinataire = async (usr) => ({ usr, moi: false });',
  '/lib/app/suivi.ts': 'export const relireEtGarder = async () => {}; export const seuilsSuivi = async () => ({});',
  '/lib/app/lectureDuPoint.ts': 'export const reponsesAuPoint = async () => [];',
  '/lib/app/supabase.ts': `export const clientService = () => ({ from: (table) => { let valeurs = null; let id = null; const q = { select: () => q, not: () => q, eq: (k, v) => { if (k === 'id') id = v; return q; },
  update: (v) => { valeurs = v; return q; }, maybeSingle: async () => ({ data: table === 'nolio_accords' ? null : globalThis.__fiches.find((f) => f.id === id) ?? null }),
  then: (ok, ko) => { if (valeurs && id) Object.assign(globalThis.__fiches.find((f) => f.id === id), valeurs); return Promise.resolve({ data: globalThis.__fiches, error: null }).then(ok, ko); } }; return q; } });`,
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    let r;
    try {
      r = nextResolve(specifier.startsWith('@/') ? pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href : specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) r = nextResolve(`${specifier}.ts`, context);
      else throw e;
    }
    const cle = Object.keys(FAUX).find((f) => r.url.endsWith(f));
    return cle ? { url: `data:text/javascript,${encodeURIComponent(FAUX[cle])}`, shortCircuit: true } : r;
  },
});
const { poserLesPointsDuFilet, poserLesPointsALaMain, estPourLeFilet, estALaMain, aSonPointALaMain } = await import(`${RACINE}lib/app/pointALaMain.ts`);
const fiche = (id, plus = {}) => ({ id, coach_id: 'c', nolio_athlete_id: `usr_${id}`, programmation: 'auto', mode: null, ancien_le: null, en_attente_profil: false, questionnaires: null, ...plus });

test('le filet sert les coachés en automatique que leur plan n’a pas servis, une fois', async () => {
  globalThis.__envois = [];
  globalThis.__fiches = [fiche('a'), fiche('servi'), fiche('ancien', { ancien_le: '2026-11-01' }), fiche('main', { programmation: 'main' }), fiche('attente', { programmation: 'main', en_attente_profil: true }), fiche('mode', { mode: 'plan' })];
  await poserLesPointsDuFilet('2026-12-06', new Set(['usr_servi']));
  assert.deepEqual(globalThis.__envois, ['usr_a']);
  await poserLesPointsDuFilet('2026-12-06', new Set(['usr_servi']));
  assert.deepEqual(globalThis.__envois, ['usr_a'], 'jamais deux le même dimanche');
  assert.equal(estPourLeFilet(fiche('x', { programmation: 'main' })), false);
});

test('le passage du matin : les plans, puis le filet pour les coachés non servis ; au journal, des nombres seulement', () => {
  const code = readFileSync(`${RACINE}lib/app/passagesV9.ts`, 'utf8');
  assert.ok(code.indexOf('const plans = await passer(') < code.indexOf('await poserLesPointsDuFilet(jour, servis'));
  assert.ok(code.includes('if (o.coache && o.nolioAthlete && (r || dejaPose)) servis.add(o.nolioAthlete);'));
  const journal = code.slice(code.indexOf('console.log(`Point du dimanche'), code.indexOf('return comptes;', code.indexOf('console.log(`Point du dimanche')));
  assert.ok(!/\.plan\b|nolioAthlete|\.nom\b/.test(journal));
});

test('les fiches en attente de profil reçoivent le point des coachés à la main (30/11), les anciennes et retirées non ; leurs signaux ne changent pas', async () => {
  globalThis.__envois = [];
  globalThis.__fiches = [fiche('main', { programmation: 'main' }), fiche('attente', { programmation: 'main', en_attente_profil: true }), fiche('retiree', { programmation: 'main', ancien_le: '2026-11-29', questionnaires: { retire: true } }), fiche('auto')];
  await poserLesPointsALaMain('2026-12-06');
  assert.deepEqual(globalThis.__envois, ['usr_main', 'usr_attente']);
  const attente = fiche('x', { programmation: 'main', en_attente_profil: true });
  assert.equal(aSonPointALaMain(attente), true);
  assert.equal(estALaMain(attente), false, 'ses signaux du soir : comme avant');
});
