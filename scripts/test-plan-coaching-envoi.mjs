#!/usr/bin/env node
/**
 * L'ENVOI DU PLAN D'UN COACHING DANS NOLIO (739) : au clic du coach seulement, depuis le jour de départ, reprenable sans doubler, jamais un DELETE, sans
 * ranger le coaché parmi les acheteurs, sans nutrition ni cibles ensuite. Un coaché inventé, un faux Nolio, sans réseau.
 *
 *   node --test scripts/test-plan-coaching-envoi.mjs
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-envoi-vendu.mjs`).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (['./supabase', './nolio', './ecriture', './rangement', './reperes'].includes(specifier)) return { url: MONDE, shortCircuit: true };
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try { return nextResolve(specifier, context); } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const M = await import(MONDE);
const E = await import(`${RACINE}lib/app/planCoachingEnvoi.ts`);

const metrique = (metric) => ({ type: 'metric', metric, percent: 70, percent_max: 80 });
const etape = (metric) => ({ kind: 'step', intensity: 'work', duration: { value: 600, unit: 's' }, targets: [metrique(metric), { type: 'rpe', rpe: 3 }] });
const seance = (id, date, metric) => ({ id, famille: 'seuil1', metriques: [metric], nolio: { name: `Séance ${id}`, sport: 'spt_a', date_start: date, duration: { value: 600, unit: 's' },
  rpe: 3, show_rpe: true, color: '#000000', description_html: '<p>Texte</p>', workout: [{ kind: 'repeat', times: 2, steps: [etape(metric)] }] } });
const note = (moment, date, name) => ({ moment, note: { name, date_start: date, color: '#111111', ...(moment === 'repos' ? { note_type: 'rest' } : { description: 'x' }) } });
const cycle = (debut, fin) => ({ name: 'Fondations', date_start: debut, date_end: fin, color: '#37474F', description: 'La base.' });
// Le plan d'un coaching tel que le moteur le rend : la 1re semaine coupée au jour de départ (le lundi 2027-02-15), `coaching: true`.
const PLAN = { coaching: true, date_debut: '2027-02-15', sl_actuelle_min: 100, sl_minimale_min: 100, nombre_de_semaines: 2,
  course: { nom: 'Trail inventé', date: '2027-02-28', distance_km: 20, dplus_m: 500 }, semaines: [
    { numero: 1, nolio: { cycle: cycle('2027-02-15', '2027-02-21'), seances: [seance('S1-mardi', '2027-02-16', 'VITESSECRITIQUERUNNING'), seance('S1-jeudi', '2027-02-18', 'FCSEUIL2')],
      notes: [note('premiere_semaine', '2027-02-15', 'Ta semaine'), note('repos', '2027-02-17', 'Repos'), { moment: 'test', note: null }] } },
    { numero: 2, nolio: { cycle: cycle('2027-02-22', '2027-02-28'), seances: [seance('S2-mardi', '2027-02-23', 'FCSEUIL2')], notes: [note('repos', '2027-02-22', 'Repos')] } },
  ] };
// La ligne `plans` de l'objectif du coaché : celle d'avant la génération, que l'app du coaché lit ; le plan de coaching est dans `plans_coaching`.
const LIGNE_V1 = { id: 'p1', compte_id: 'compte_coach', course_date: '2027-02-28', schema: 1, nolio_statut: 'actif', nolio_athlete_id: null,
  parametres: { quoi: 'v1' }, demarre_le: null, intake: { course_nom: 'Trail inventé' }, donnees: { schema: 1, course: { nom: 'Trail inventé' } } };
const ligne = (suite = {}) => ({ ...structuredClone(LIGNE_V1), ...suite });
// `plan` : le plan gardé dans plans_coaching (null : aucun).
const monde = (suite, tables, plan = PLAN) => M.nouveauMonde({ plans: [ligne(suite)], plans_coaching: plan ? [{ plan_id: 'p1', donnees: structuredClone(plan) }] : [], coaching: [{ plan_id: 'p1', athlete_id: 'a1', coach_id: 'coach1' }],
  athletes_coaches: [{ id: 'a1', profil: {}, nolio_athlete_id: 'usr_a', vc_ms: 4.2, fc_seuil2: null }], ...tables });
const envoyer = (o) => E.envoyerLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', aujourdhui: '2027-02-10', ...o });
const posts = (m) => m.appels.filter((a) => a.methode === 'POST' && a.chemin.startsWith('planned/'));
const stock = (m) => Object.fromEntries(Object.entries(m.nolio).map(([k, v]) => [k.split('/')[1], v.length]));

test('le clic envoie tout, à l’athlète de la fiche, sans rien supprimer ; l’état est noté sur le plan de coaching, la ligne de l’objectif n’est pas touchée', async () => {
  const m = monde();
  const avant = structuredClone(m.tables.plans_coaching[0].donnees);
  const ligneAvant = structuredClone(m.tables.plans[0]);
  const r = await envoyer();
  assert.deepEqual([r.ok, r.fini, r.aReprendre], [true, true, false]);
  assert.equal(r.message, 'Le plan est dans le Nolio du coaché.');
  assert.deepEqual(stock(m), { competitions: 1, cycles: 2, trainings: 3, notes: 3 });
  assert.ok(posts(m).every((a) => a.corps.athletes[0] === 'usr_a'));
  assert.equal(m.appels.filter((a) => a.methode === 'DELETE').length, 0);
  // La vitesse critique est dans la fiche : sa cible reste ; la FC au seuil 2 n'y est pas : sa cible part sans valeur.
  const vc = m.nolio['planned/trainings/'].find((x) => x.name === 'Séance S1-mardi');
  assert.equal(vc.workout[0].steps[0].targets.length, 2);
  const fc = m.nolio['planned/trainings/'].find((x) => x.name === 'Séance S1-jeudi');
  assert.deepEqual(fc.workout[0].steps[0].targets, [{ type: 'rpe', rpe: 3 }]);
  const gardee = m.tables.plans_coaching[0].donnees;
  assert.equal(gardee.envoi.etat, 'fait');
  assert.deepEqual({ ...gardee, envoi: undefined }, { ...avant, envoi: undefined });
  assert.deepEqual(m.tables.plans[0], ligneAvant, 'la ligne de l’objectif (lue par l’app du coaché) n’a pas bougé');
  assert.equal(m.rangements, 0, 'le coaché ne rejoint pas le groupe des acheteurs');
  assert.ok(!m.appels.some((a) => a.chemin.startsWith('settings/zones')), 'aucune zone Nolio réécrite');
  assert.ok(!m.tables.nolio_envois.some((x) => x.semaine === 'vendu:verrou'));
  const n = m.appels.length;
  const encore = await envoyer();
  assert.equal(encore.message, 'Ce plan est déjà dans le Nolio du coaché.');
  assert.equal(m.appels.length, n);
});

test('rien du passé : un envoi tardif ne pose que ce qui est à partir d’aujourd’hui, et jamais avant le jour de départ', async () => {
  const m = monde();
  await envoyer({ aujourdhui: '2027-02-18' });
  const noms = m.nolio['planned/trainings/'].map((x) => x.name).sort();
  assert.deepEqual(noms, ['Séance S1-jeudi', 'Séance S2-mardi']);
  // Un jour de départ dans le futur : rien ne part avant lui, même si aujourd'hui est plus tôt.
  const m2 = monde({}, {}, { ...structuredClone(PLAN), date_debut: '2027-02-22' });
  await envoyer();
  assert.ok(m2.nolio['planned/trainings/'].every((x) => x.date_start >= '2027-02-22'));
  assert.ok(m2.nolio['planned/notes/'].every((x) => x.date_start >= '2027-02-22'));
  assert.ok(m2.nolio['planned/cycles/'].every((x) => x.date_end >= '2027-02-22'));
});

test('un quota Nolio : arrêt propre, la reprise ne repose que ce qui manque, sans double', async () => {
  const m = monde();
  let compte = 0;
  m.pannes.push({ si: (methode, route) => methode === 'POST' && route === 'planned/trainings/' && ++compte === 2, statut: 429 });
  const r1 = await envoyer();
  assert.deepEqual([r1.ok, r1.fini, r1.aReprendre], [false, false, true]);
  assert.match(r1.message, /quota|limite/i);
  assert.equal(m.tables.plans_coaching[0].donnees.envoi.etat, 'en_cours');
  assert.ok(!m.tables.nolio_envois.some((x) => x.semaine === 'vendu:verrou'));
  const r2 = await envoyer();
  assert.equal(r2.fini, true);
  assert.deepEqual(stock(m), { competitions: 1, cycles: 2, trainings: 3, notes: 3 });
});

test('seul le coach de l’objectif peut envoyer ; un autre coach, rien ne part', async () => {
  const m = monde();
  const r = await envoyer({ coachId: 'coach2' });
  assert.deepEqual([r.ok, r.message], [false, 'Réservé au coach de cet objectif.']);
  assert.equal(m.appels.length, 0);
  assert.equal((await envoyer({ coachId: null })).ok, false);
});

test('seulement un plan de coaching généré : un objectif v1 sans plan gardé ou un plan acheté ne part pas par ce chemin', async () => {
  for (const suite of [{ schema: 1, parametres: { quoi: 'v1' }, donnees: { schema: 1 } }, { schema: 100, donnees: { athlete: { nom: 'X' }, course: {}, vendu: { plan: PLAN } } }]) {
    const m = monde(suite, {}, null);
    const r = await envoyer();
    assert.equal(r.ok, false);
    assert.match(r.message, /pas de plan de coaching/);
    assert.equal(posts(m).length, 0);
  }
});

test('un coaché pas encore dans l’équipe Nolio, une course passée : rien ne part', async () => {
  const m = monde({}, { athletes_coaches: [{ id: 'a1', profil: {}, nolio_athlete_id: null }] });
  assert.match((await envoyer()).message, /pas encore dans ton équipe Nolio/);
  assert.equal(posts(m).length, 0);
  const m2 = monde();
  assert.match((await envoyer({ aujourdhui: '2027-03-01' })).message, /course est passée/);
  assert.equal(posts(m2).length, 0);
});

test('un envoi déjà en cours (verrou frais) : rien n’est posé', async () => {
  const m = monde({}, { nolio_envois: [{ plan_id: 'p1', semaine: 'vendu:verrou', coach_id: 'coach', seances: [], envoye_le: new Date().toISOString() }] });
  const r = await envoyer();
  assert.match(r.message, /déjà en cours/);
  assert.equal(posts(m).length, 0);
});
