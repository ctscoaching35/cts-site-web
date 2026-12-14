#!/usr/bin/env node
/**
 * LE POINT DE FIN DE SEMAINE, COACHING EN PAUSE (textes validés par le coach le 07/12/2026) : tous les coachés reliés le reçoivent, six questions, que le coach lit. Des athlètes inventés.
 *
 *   node --test scripts/test-point-de-fin-de-semaine.mjs
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

delete process.env.CTS_PAUSE_COACHES;
const RACINE = new URL('..', import.meta.url).pathname;
const piece = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const PIECES = {
  '/lib/app/supabase.ts': 'export const clientService = () => globalThis.__base;',
  '/lib/app/coaching.ts': 'export const destinataire = async (usr) => ({ moi: false, usr });',
  '/lib/app/nolio.ts': `
export const refusNolio = (r, quoi) => 'refus : ' + quoi;
export const listeNolio = async (chemin) => { const usr = /athlete=(usr_\\w+)/.exec(chemin)?.[1]; return structuredClone(globalThis.__resultats[usr] ?? []); };
export const appelNolio = async (methode, chemin, corps) => { globalThis.__appels.push([methode, chemin, corps]); return { statut: 201, corps: { id: 'pqz_' + corps.athletes?.[0] } }; };`,
  '/lib/app/suivi.ts': 'export const seuilsSuivi = async () => ({}); export const relireEtGarder = async (coach, usr) => { globalThis.__signaux.push(usr); };',
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    const cible = specifier.startsWith('@/') ? pathToFileURL(`${RACINE}${specifier.slice(2)}`).href : specifier;
    let r;
    try {
      r = nextResolve(cible, context);
    } catch (e) {
      if (!/^(file:|\.)/.test(cible) || cible.endsWith('.ts')) throw e;
      r = nextResolve(`${cible}.ts`, context);
    }
    const remplace = Object.keys(PIECES).find((f) => r.url.endsWith(f));
    return remplace ? { url: piece(PIECES[remplace]), shortCircuit: true } : r;
  },
});
const charge = (f) => import(pathToFileURL(`${RACINE}lib/app/${f}.ts`).href);
const m = await charge('pointALaMain');
const { lireSonPoint } = await charge('lectureDuPoint');
const { suiteDeLaFiche } = await charge('hooperDuDimanche');
const { texteDuRappelV9 } = await charge('rappelDimancheV9');

const DIMANCHE = '2026-11-29';
const fiche = (id, plus = {}) => ({ id, coach_id: 'c1', nolio_athlete_id: `usr_${id}`, programmation: 'main', mode: 'coaching', questionnaires: { hooper: `h_${id}` }, ...plus });

function monde({ accords = ['usr_a'], resultats = {} } = {}) {
  const fiches = [fiche('a'), fiche('b'), fiche('auto', { programmation: 'auto' }), fiche('plan', { mode: 'plan' }), fiche('attente', { en_attente_profil: true }), fiche('ancien', { ancien_le: '2026-11-01' })];
  const requete = (table) => {
    const filtres = [];
    let maj = null;
    const q = {};
    for (const x of ['select', 'not']) q[x] = () => q;
    q.eq = (c, v) => { filtres.push([c, v]); return q; };
    q.update = (v) => { maj = v; return q; };
    const lignes = () => (table === 'nolio_accords' ? accords.map((u) => ({ coach_id: 'c1', nolio_athlete_id: u, accord_le: '2026-11-01' })) : fiches).filter((l) => filtres.every(([c, v]) => l[c] === v));
    const jouer = () => { if (maj) { for (const l of lignes()) Object.assign(l, structuredClone(maj)); return { error: null }; } return { data: structuredClone(lignes()), error: null }; };
    q.maybeSingle = async () => ({ data: structuredClone(lignes()[0] ?? null), error: null });
    q.then = (oui, non) => Promise.resolve(jouer()).then(oui, non);
    return q;
  };
  Object.assign(globalThis, { __base: { from: requete }, __appels: [], __resultats: resultats, __signaux: [] });
  return fiches;
}
const poses = (chemin) => globalThis.__appels.filter(([, c]) => c === chemin).map(([, , corps]) => corps);

test('coaching en pause : tous les coachés reliés, en automatique comme à la main ; ni acheteur ni ancien ; une seule fois', async () => {
  monde();
  await m.poserLesPointsDeFinDeSemaine(DIMANCHE);
  const qui = globalThis.__appels.map(([, , c]) => c.athletes[0]).sort();
  assert.deepEqual(qui, ['usr_a', 'usr_attente', 'usr_auto', 'usr_b']);
  await m.poserLesPointsDeFinDeSemaine(DIMANCHE);
  assert.equal(globalThis.__appels.length, 4);
});

test('les six questions validées le 14/12, dans l’ordre, sans question de santé', async () => {
  monde();
  await m.poserLesPointsDeFinDeSemaine(DIMANCHE);
  const quiz = globalThis.__appels[0][2];
  assert.equal(quiz.name, 'Ton point du dimanche');
  assert.equal(quiz.description, 'Deux minutes après ta dernière sortie : je lis tes réponses pour préparer ta semaine.');
  assert.deepEqual(quiz.items.map((i) => [i.question, i.type, i.is_mandatory]), [
    ['Comment s’est passée ta semaine d’entraînement ? (0 : très mal, 10 : très bien)', 'number', true],
    ['Des précisions sur ta semaine à me faire remonter ?', 'long_text', false],
    ['Quels jours peux-tu courir la semaine prochaine ?', 'multiple_choices', true],
    ['Quel jour pour ta sortie longue (parmi les jours cochés) ?', 'unique_choice', true],
    ['Combien de séances veux-tu faire la semaine prochaine ?', 'number', true],
    ['Des questions, des choses à venir ou un retour plus général ?', 'long_text', false],
  ]);
});

test('sa page : la note sur 10, les jours, les séances ; son retour est signalé, jamais recopié', async () => {
  monde({ resultats: { usr_a: [{ id: 'r', name: 'Ton point du dimanche', date_start: '2026-11-29T18:00:00', items: [
    { question: 'Comment s’est passée ta semaine d’entraînement ? (0 : très mal, 10 : très bien)', value: 3 },
    { question: 'Quels jours peux-tu courir la semaine prochaine ?', value: [1, 3] },
    { question: 'Combien de séances veux-tu faire la semaine prochaine ?', value: 4 },
    { question: 'Un retour pour moi ?', value: 'genou qui tire' },
  ] }] } });
  const p = await lireSonPoint('usr_a', true, null, DIMANCHE);
  assert.equal(p.note, 3);
  assert.equal(p.mot, true);
  assert.equal(p.reponses.nb_seances, 4);
  assert.equal(p.reponses.jours.length, 2);
  assert.ok(!JSON.stringify(p).includes('genou'));
});

test('le jour de la sortie longue se lit ; une précision sur la semaine est signalée elle aussi', async () => {
  monde({ resultats: { usr_a: [{ id: 'r', name: 'Ton point du dimanche', date_start: '2026-11-29T18:00:00', items: [
    { question: 'Des précisions sur ta semaine à me faire remonter ?', value: 'genou qui tire' },
    { question: 'Quel jour pour ta sortie longue (parmi les jours cochés) ?', value: [6] },
  ] }] } });
  const p = await lireSonPoint('usr_a', true, null, DIMANCHE);
  assert.equal(p.mot, true);
  assert.equal(p.reponses.jour_sl, 'dimanche');
  assert.ok(!JSON.stringify(p).includes('genou'));
});
