#!/usr/bin/env node
/**
 * LA PAGE « TON PLAN » ET L'INTERRUPTEUR DE LA VENTE (lot 1 du site des plans, 18/12/2026) : la lecture défensive de
 * `ton_plan` (sur deux réponses du moteur à des coureurs inventés, lib/app/tonPlanExemple/), l'appel serveur de
 * /v1/plan-vendu/resume et ses refus, et la porte lue en base (fermée par défaut). Sans réseau ni base : doublures.
 *
 *   node --test scripts/test-ton-plan.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-apercu.mjs`).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/headers') return { url: MONDE, shortCircuit: true };
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const T = await import(`${RACINE}lib/tonPlan.ts`);
const V = await import(`${RACINE}lib/planVendu.ts`);
const acces = await import(`${RACINE}lib/planAcces.ts`);
const reglage = await import(`${RACINE}lib/planReglage.ts`);
const exemple = (nom) => JSON.parse(readFileSync(`${RACINE}lib/app/tonPlanExemple/${nom}.json`, 'utf8'));
const copie = () => structuredClone(exemple('trail-court').resume.ton_plan);

test('les deux réponses du moteur se lisent : une semaine, un volume, les étapes, les rendez-vous, les mots', () => {
  for (const nom of ['trail-court', 'trail-long']) {
    const brut = exemple(nom).resume.ton_plan;
    const p = T.lireTonPlan(brut);
    assert.ok(p, nom);
    assert.equal(p.semaines.length, brut.plan.duree_semaines);
    assert.equal(p.volumes.length, p.semaines.length);
    assert.equal(p.etapes.length, brut.frise.etapes.length);
    assert.equal(p.rendezVous.length, brut.rendez_vous.length);
    assert.equal(p.mots.length, brut.mots.length);
    assert.deepEqual(p.recoit, { seances: brut.cartes.seances, renfos: brut.cartes.renfos });
  }
  const p = T.lireTonPlan(copie());
  assert.equal(p.course.format, 'Trail Court, 28\u00a0km et 800\u00a0m de D+');
  assert.deepEqual(p.faitPourToi, ['7 jours possibles', 'Sortie longue le dimanche', 'Une côte de 6 min', 'Pas de tapis']);
});

test('les textes : « page « Tes tests » » ne se coupe pas', () => {
  const p = T.lireTonPlan(copie());
  assert.ok(p.noteTests.includes('page\u00a0«\u00a0Tes\u00a0tests\u00a0»'));
});

test('une réponse bancale rend null, sans erreur', () => {
  for (const brut of [null, undefined, 'x', [], {}, { course: 1 }]) assert.equal(T.lireTonPlan(brut), null);
  const casses = [
    (t) => { t.frise.semaines = []; },
    (t) => { t.frise.semaines[2].type = null; },
    (t) => { delete t.frise.semaines[2].volume_min; },
    (t) => { t.frise.semaines.splice(3, 1); },
    (t) => { t.plan.debut = 'bientôt'; },
    (t) => { delete t.chiffres.depart; },
    (t) => { t.cartes = null; },
  ];
  for (const casse of casses) {
    const t = copie();
    casse(t);
    assert.equal(T.lireTonPlan(t), null, String(casse));
  }
});

test('ce qui est secondaire et abîmé est laissé de côté, la page tient', () => {
  const t = copie();
  t.rendez_vous.push({ genre: 'inconnu' }, null);
  t.mots = 'rien';
  t.frise.etapes.push({ cle: 'x', semaines: [40, 2] });
  delete t.fait_pour_toi;
  const p = T.lireTonPlan(t);
  assert.equal(p.rendezVous.length, copie().rendez_vous.length);
  assert.deepEqual(p.mots, []);
  assert.deepEqual(p.faitPourToi, []);
  assert.equal(p.etapes.length, 4);
});

test('le résumé : les refus du moteur, et « indisponible » pour le reste', () => {
  const refus = { code: 'course_passee', champ: 'date_course', message: 'Ta course est déjà passée.' };
  assert.deepEqual(V.classerResume(422, { refus: [refus] }), { type: 'refus', refus: [refus] });
  assert.deepEqual(V.classerResume(422, refus), { type: 'refus', refus: [refus] });
  assert.equal(V.classerResume(200, exemple('trail-court')).type, 'ok');
  for (const [statut, corps] of [[200, {}], [200, null], [422, {}], [422, { refus: [{}] }], [400, { error: 'parametres' }], [500, null]]) {
    assert.deepEqual(V.classerResume(statut, corps), { type: 'indisponible' });
  }
});

test('l’appel : la route du moteur, le code du serveur, aucune identité, et le réseau coupé ne casse rien', async () => {
  process.env.CTS_API_CLE = 'cle-de-test';
  const envois = [];
  globalThis.fetch = async (url, init) => { envois.push({ url: String(url), init }); return new Response(JSON.stringify(exemple('trail-court')), { status: 200 }); };
  const r = await V.lireResumePlanVendu({ course_nom: 'Trail fictif', email: 'a@cts-coaching.test', nom: 'Alix' }, '2026-12-18');
  assert.equal(r.type, 'ok');
  assert.match(envois[0].url, /\/v1\/plan-vendu\/resume$/);
  assert.equal(envois[0].init.headers['X-CTS-Cle'], 'cle-de-test');
  assert.deepEqual(JSON.parse(envois[0].init.body), { questionnaire: { course_nom: 'Trail fictif' }, date_achat: '2026-12-18' });
  globalThis.fetch = async () => { throw new Error('réseau'); };
  assert.deepEqual(await V.lireResumePlanVendu({}, '2026-12-18'), { type: 'indisponible' });
});

// La porte : `lignes` est ce que la table renvoie (PostgREST), une heure différente à chaque appel pour passer le cache.
let horloge = 0;
const lireLaBase = () => reglage.plansOuvertsEnBase((horloge += 10 * reglage.DUREE_CACHE_REGLAGE_MS));
function base(reponse) {
  const appels = [];
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://exemple.supabase.co/rest/v1/';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'cle-de-service-de-test';
  globalThis.fetch = async (url) => {
    appels.push(String(url));
    if (reponse instanceof Error) throw reponse;
    return new Response(JSON.stringify(reponse.corps), { status: reponse.statut ?? 200, headers: { 'content-type': 'application/json' } });
  };
  return appels;
}

test('la porte en base : ouverte sur `true` seulement', async () => {
  const appels = base({ corps: [{ valeur: true }] });
  assert.equal(await lireLaBase(), true);
  assert.match(appels[0], /^https:\/\/exemple\.supabase\.co\/rest\/v1\/reglages\?.*cle=eq\.plans_ouverts/);
  for (const corps of [[{ valeur: false }], [{ valeur: 'true' }], []]) {
    base({ corps });
    assert.equal(await lireLaBase(), false, JSON.stringify(corps));
  }
});

test('la porte en base : table absente, erreur, réseau ou variables absentes = fermée', async () => {
  base({ statut: 404, corps: { code: '42P01', message: 'relation "public.reglages" does not exist' } });
  assert.equal(await lireLaBase(), false);
  base(new Error('réseau'));
  assert.equal(await lireLaBase(), false);
  const appels = base({ corps: [{ valeur: true }] });
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert.equal(await lireLaBase(), false);
  assert.equal(appels.length, 0);
});

test('la porte en base : gardée 30 secondes', async () => {
  const appels = base({ corps: [{ valeur: true }] });
  const depart = (horloge += 10 * reglage.DUREE_CACHE_REGLAGE_MS);
  await reglage.plansOuvertsEnBase(depart);
  await reglage.plansOuvertsEnBase(depart + reglage.DUREE_CACHE_REGLAGE_MS - 1);
  assert.equal(appels.length, 1);
  await reglage.plansOuvertsEnBase(depart + reglage.DUREE_CACHE_REGLAGE_MS);
  assert.equal(appels.length, 2);
  horloge = depart + reglage.DUREE_CACHE_REGLAGE_MS;
});

test('planOuvert : fermé par défaut ; la variable et l’invitation ouvrent sans lire la base', async () => {
  globalThis.__apercu = { cookies: {} };
  delete process.env.CTS_PLAN_OUVERT;
  delete process.env.CTS_INVITATION;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  // Les tests précédents datent leur cache près de zéro : à l’heure réelle il est périmé, la base est relue (vide : fermé).
  const appels = base({ corps: [] });
  assert.equal(await acces.planOuvert(), false);
  appels.length = 0;
  process.env.CTS_PLAN_OUVERT = '1';
  assert.equal(await acces.planOuvert(), true);
  delete process.env.CTS_PLAN_OUVERT;
  process.env.CTS_INVITATION = 'mot';
  globalThis.__apercu.cookies = { cts_invitation: 'mot' };
  assert.equal(await acces.planOuvert(), true);
  assert.equal(appels.length, 0);
});

test('la migration naît fermée et ne donne rien aux visiteurs', () => {
  const sql = readFileSync(`${RACINE}supabase/migrations/20261218100000_reglages_plans_ouverts.sql`, 'utf8');
  assert.match(sql, /values \('plans_ouverts', false\)/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.reglages from anon, authenticated/);
  assert.equal(/create policy|grant /i.test(sql), false);
});
