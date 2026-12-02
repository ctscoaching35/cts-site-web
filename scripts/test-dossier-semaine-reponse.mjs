#!/usr/bin/env node
/**
 * LA RÉPONSE DU DIMANCHE DANS LE DOSSIER : `garderLaReponseDuDimanche` (lib/app/dossier.ts), appelée par l'écriture normale
 * de la semaine (garderEcriture) et par garderReponsesLues. Cas fictifs : un faux `service`, sans réseau ni base.
 *
 *   node --test scripts/test-dossier-semaine-reponse.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

registerHooks({
  resolve(specifier, context, nextResolve) {
    try { return nextResolve(specifier, context); } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const { garderLaReponseDuDimanche } = await import('../lib/app/dossier.ts');

function faux({ athlete = 'athlete-fictif-1', echec = false } = {}) {
  const appels = [];
  return {
    appels,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: athlete ? { athlete_id: athlete } : null }) }) }) }),
    rpc: async (nom, args) => { appels.push({ nom, ...args }); return { data: null, error: echec ? { message: 'refusé' } : null }; },
  };
}
const REPONSES = { version: 'normale', jours: ['mardi', 'jeudi'], jour_sl: 'dimanche', nb_seances: 2, fatigue_oui: true, arret: 'non', cause: 'x' };

test('une réponse normale : un appel modifier_dossier(semaine_reponse, …, dimanche) avec les bonnes clés', async () => {
  const s = faux();
  await garderLaReponseDuDimanche(s, 'plan-1', '2026-12-06', REPONSES);
  assert.equal(s.appels.length, 1);
  assert.deepEqual(s.appels[0], { nom: 'modifier_dossier', p_athlete: 'athlete-fictif-1', p_champ: 'semaine_reponse', p_par: 'dimanche', p_compte: null,
    p_valeur: { le: '2026-12-06', jours: ['mardi', 'jeudi'], jour_sl: 'dimanche', nb_seances: 2, fatigue: true, arret: 'non' } });
});

test('sans réponse (null, vide, version seule) ou sans athlète : aucun appel', async () => {
  const s = faux();
  await garderLaReponseDuDimanche(s, 'plan-1', '2026-12-06', null);
  await garderLaReponseDuDimanche(s, 'plan-1', '2026-12-06', undefined);
  await garderLaReponseDuDimanche(s, 'plan-1', '2026-12-06', {});
  await garderLaReponseDuDimanche(s, 'plan-1', '2026-12-06', { version: 'normale' });
  const acheteur = faux({ athlete: null });
  await garderLaReponseDuDimanche(acheteur, 'plan-2', '2026-12-06', REPONSES);
  assert.equal(s.appels.length + acheteur.appels.length, 0);
});

test('échec de la rpc : pas d\'exception, erreur journalisée', async () => {
  const s = faux({ echec: true });
  const vues = [];
  const avant = console.error;
  console.error = (...a) => vues.push(a.join(' '));
  try { await garderLaReponseDuDimanche(s, 'plan-1', '2026-12-06', REPONSES); } finally { console.error = avant; }
  assert.equal(s.appels.length, 1);
  assert.equal(vues.length, 1);
  assert.match(vues[0], /non rangée dans le dossier/);
});

test('câblage : l\'écriture normale et la réécriture passent leurs réponses à garderEcriture ; un seul code d\'écriture', () => {
  const passe = readFileSync(new URL('../lib/app/passeUnPlanV9.ts', import.meta.url), 'utf8');
  assert.match(passe, /c\.garderEcriture\(ecrite, etatApresEcriture\(c\.etat, ecrite\), reponses\)/);
  assert.match(passe, /c\.garderEcriture\(suite\.ecrite, suite\.etat, reponses\)/);
  const ports = readFileSync(new URL('../lib/app/passagesV9.ts', import.meta.url), 'utf8');
  assert.equal(ports.match(/garderLaReponseDuDimanche\(service/g).length, 2);
  assert.doesNotMatch(ports, /'semaine_reponse'/);
});
