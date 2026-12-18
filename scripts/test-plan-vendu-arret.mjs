#!/usr/bin/env node
/**
 * « Arrêter cette préparation (remboursée) » sur un plan acheté figé (lot 3c) : plus d'écriture ni d'envoi, et seul ce que
 * l'app a posé et qui est à venir quitte son Nolio. Un acheteur inventé, un faux Nolio, sans réseau.
 *
 *   node --test scripts/test-plan-vendu-arret.mjs
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-envoi-vendu.mjs`).href;
const NOLIO = `export * from '${MONDE}';
import { appelNolio as appel, monde } from '${MONDE}';
export const athletesNolio = async () => [];
export const coachs = () => ['coach@exemple.fr'];
export const sansVitesseImpossible = (x) => x;
export const SPORTS_COURSE = new Set();
export const coachConnecte = async () => null;
export const nolioConfigure = () => true;
export class ErreurNolio extends Error {}
export const kmNolio = () => null, convertirIdsV1 = async () => null, completerLesEtapes = () => null, estEnvoyee = () => false,
  lundisALire = () => [], lundisDuDepart = () => [], nolioDepuisNolio = () => null, vueDuDepart = () => null;
export async function appelNolio(methode, chemin, ...reste) {
  if (methode !== 'DELETE') return appel(methode, chemin, ...reste);
  const route = chemin.split('?')[0];
  monde().appels.push({ methode, chemin: route });
  const [, liste, id] = /^(planned\\/[a-z]+\\/)([^/]+)\\/$/.exec(route) ?? [];
  if (liste) monde().nolio[liste] = monde().nolio[liste].filter((x) => x.id !== id);
  return { statut: 204, corps: null };
}`;
const SUPABASE = `export * from '${MONDE}';
import { clientService as base } from '${MONDE}';
export const clientService = () => ({ ...base(), auth: { admin: { listUsers: async () => ({ data: { users: [{ id: 'coach', email: 'coach@exemple.fr' }] } }) } } });
export const clientServeur = async () => clientService();
export const supabaseConfigure = () => true;`;
const DEMO = `export const demonstrationCoachOuverte = () => false; export const moteurDemonstration = async () => null;
export const COACH_DEMONSTRATION = null; export const nolioDemonstration = () => null; export const poserLeJourSimule = () => {};
export const clientDemonstration = () => null; export const seuilsDemonstration = () => null;`;
const data = (code) => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') return data('export const cache = (f) => f;');
    if (specifier === 'next/headers') return data('export const cookies = async () => null; export const headers = async () => null;');
    if (specifier === 'next/server') return data('export const after = () => {};');
    if (specifier === './demonstrationCoach') return data(DEMO);
    if (specifier === './nolio') return data(NOLIO);
    if (specifier === './supabase') return data(SUPABASE);
    const chemin = specifier.startsWith('@/') ? pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href : specifier;
    try {
      return nextResolve(chemin, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const M = await import(MONDE);
const E = await import(`${RACINE}lib/app/ecriture.ts`);
const jour = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

test('un plan figé s’arrête : marqué, plus « actif », et seul ce que l’app a posé à venir quitte son Nolio', async () => {
  const m = M.nouveauMonde({
    plans: [{ id: 'p1', compte_id: 'c1', schema: 100, course_date: jour(60), nolio_statut: 'actif', nolio_athlete_id: 'usr_a',
      donnees: { athlete: { nom: 'Camille' }, course: {}, vendu: { plan: { semaines: [] } } } }],
    nolio_envois: [{ plan_id: 'p1', semaine: 'vendu:S1', seances: [{ jour_id: 'a', nolio_id: 'passee' }, { jour_id: 'b', nolio_id: 'avenir' },
      { jour_id: 'c', nolio_id: null, tentative: true }] }],
  });
  m.nolio['planned/trainings/'] = [{ id: 'passee', date_start: jour(-3) }, { id: 'avenir', date_start: jour(5) }, { id: 'a_lui', date_start: jour(6) }];
  const soucis = await E.arreterLaPreparation('p1');
  assert.deepEqual(m.nolio['planned/trainings/'].map((x) => x.id), ['passee', 'a_lui']);
  assert.match(soucis.join(' '), /1 envoi\(s\) resté\(s\) sans réponse/);
  assert.ok(m.tables.plans[0].donnees.vendu.arretee_le);
  assert.ok(m.tables.plans[0].arretee_le);
  assert.equal(m.tables.plans[0].nolio_statut, 'sorti');
  assert.ok(!m.tables.nolio_envois.some((x) => x.semaine === 'vendu:verrou'));
});

test('jamais entré dans l’équipe : arrêté sans un seul appel de retrait', async () => {
  const m = M.nouveauMonde({ plans: [{ id: 'p1', schema: 100, course_date: jour(60), nolio_statut: 'a_inviter', nolio_athlete_id: null,
    donnees: { vendu: { plan: null } } }] });
  assert.deepEqual(await E.arreterLaPreparation('p1'), []);
  assert.ok(m.tables.plans[0].donnees.vendu.arretee_le);
  assert.equal(m.appels.filter((a) => a.methode === 'DELETE').length, 0);
});
