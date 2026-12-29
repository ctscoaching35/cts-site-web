#!/usr/bin/env node
/**
 * L'ENVOI D'UN PLAN ACHETÉ DANS NOLIO (lot 3b : 386, 444, 688, 689) : tout le plan, reprenable sans doubler, jamais un
 * DELETE, les cibles après un test. Un acheteur inventé, un faux Nolio, sans réseau.
 *
 *   node --test scripts/test-plan-vendu-envoi.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-envoi-vendu.mjs`).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (['./supabase', './nolio', './ecriture', './rangement', './reperes'].includes(specifier)) return { url: MONDE, shortCircuit: true };
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const M = await import(MONDE);
const E = await import(`${RACINE}lib/app/planVenduEnvoi.ts`);
const C = await import(`${RACINE}lib/app/planVenduCibles.ts`);

const AUJOURDHUI = '2027-02-12';
const metrique = (metric) => ({ type: 'metric', metric, percent: 70, percent_max: 80 });
const etape = (metric) => ({ kind: 'step', intensity: 'work', duration: { value: 600, unit: 's' }, targets: [metrique(metric), { type: 'rpe', rpe: 3 }] });
const seance = (id, date, metric) => ({ id, famille: 'seuil1', metriques: [metric], nolio: { name: `Séance ${id}`, sport: 'spt_a', date_start: date,
  duration: { value: 600, unit: 's' }, rpe: 3, show_rpe: true, color: '#000000', description_html: '<p>Texte</p>',
  workout: [{ kind: 'repeat', times: 2, steps: [etape(metric)] }] } });
const renfo = (id, date) => ({ id, famille: 'renfo', metriques: [], nolio: { name: 'Renfo', sport: 'spt_r', date_start: date,
  duration: { value: 1500, unit: 's' }, workout: [{ kind: 'superset', exercises: [{ kind: 'exercise', exercice_nom: '90/90', sets: [{ reps: 10, rest: { value: 5 } }] }] }] } });
const note = (moment, date, name) => ({ moment, note: { name, date_start: date, color: '#111111', ...(moment === 'repos' ? { note_type: 'rest' } : { description: 'x' }) } });
const cycle = (debut, fin) => ({ name: 'Fondations', date_start: debut, date_end: fin, color: '#37474F', description: 'La base.' });
const PLAN = { course: { nom: 'Trail inventé', date: '2027-02-28', distance_km: 20, dplus_m: 500 }, semaines: [
  { numero: 1, nolio: { cycle: cycle('2027-02-15', '2027-02-21'), seances: [seance('S1-mardi', '2027-02-16', 'VITESSECRITIQUERUNNING'), renfo('S1-mercredi:renfo', '2027-02-17')],
    notes: [note('premiere_semaine', '2027-02-15', 'Ta semaine'), note('repos', '2027-02-15', 'Repos'), { moment: 'test', note: null }] } },
  { numero: 2, nolio: { cycle: cycle('2027-02-22', '2027-02-28'), seances: [seance('S2-mardi', '2027-02-23', 'FCSEUIL2')], notes: [note('repos', '2027-02-22', 'Repos')] } },
] };
const ligne = (suite = {}) => ({ id: 'p1', compte_id: 'c1', course_date: '2027-02-28', schema: 100, nolio_statut: 'actif', nolio_athlete_id: 'usr_a',
  donnees: { athlete: { nom: 'Camille' }, course: {}, vendu: { plan: PLAN } }, ...suite });
const monde = (suite, tables) => M.nouveauMonde({ plans: [ligne(suite)], ...tables });
const envoyer = (o) => E.envoyerPlanVendu('p1', { aujourdhui: AUJOURDHUI, ...o });
const posts = (m) => m.appels.filter((a) => a.methode === 'POST' && a.chemin.startsWith('planned/'));
const stock = (m) => Object.fromEntries(Object.entries(m.nolio).map(([k, v]) => [k.split('/')[1], v.length]));
const PLEIN = { competitions: 1, cycles: 2, trainings: 3, notes: 3 };

test('tout le plan part, à l’athlète, sans cible dont l’app n’a pas la valeur, puis plus rien', async () => {
  const m = monde();
  const r = await envoyer();
  assert.equal(r.quoi, 'envoyé');
  assert.deepEqual(stock(m), PLEIN);
  assert.ok(posts(m).every((a) => a.corps.athletes[0] === 'usr_a'));
  const s = m.nolio['planned/trainings/'].find((x) => x.name === 'Séance S1-mardi');
  assert.deepEqual(s.workout[0].steps[0].targets, [{ type: 'rpe', rpe: 3 }]);
  assert.equal(m.nolio['planned/trainings/'].find((x) => x.name === 'Renfo').workout[0].exercises[0].exercise, 'exo1');
  assert.equal(m.nolio['planned/competitions/'][0].goal_type, 'a');
  assert.equal(m.tables.plans[0].donnees.vendu.envoi.etat, 'fait');
  assert.equal(m.rangements, 1);
  assert.ok(!m.tables.nolio_envois.some((x) => x.semaine === 'vendu:verrou'));
  const avant = m.appels.length;
  assert.equal((await envoyer()).quoi, 'déjà envoyé');
  assert.equal(m.appels.length, avant);
});

test('rien avant l’adhésion, ni avant l’écriture ; le passé ne part pas à un athlète en retard', async () => {
  for (const suite of [{ nolio_statut: 'invite' }, { nolio_athlete_id: null }, { donnees: { vendu: { plan: null } } }]) {
    const m = monde(suite);
    await envoyer();
    assert.equal(m.appels.length, 0);
  }
  const m = monde();
  await E.envoyerPlanVendu('p1', { aujourdhui: '2027-02-22' });
  assert.deepEqual(stock(m), { competitions: 1, cycles: 1, trainings: 1, notes: 1 });
});

test('quota, panne, coupure : arrêt propre, reprise sans doubler', async () => {
  const sur = (route, nom) => (methode, r, corps) => methode === 'POST' && r === route && (!nom || corps.name === nom);
  for (const panne of [{ statut: 429 }, { statut: 500 }, { jette: true }, { jette: true, cree: true }, { statut: 500, cree: true }]) {
    const m = monde();
    m.pannes.push({ si: sur('planned/trainings/', 'Séance S2-mardi'), ...panne });
    const r = await envoyer();
    assert.match(r.quoi, /quota|arrêté/);
    assert.equal(m.alertes.length, panne.statut === 429 ? 0 : 1);
    assert.equal(m.tables.plans[0].donnees.vendu.envoi.etat, 'en_cours');
    assert.equal((await envoyer()).quoi, 'envoyé');
    assert.deepEqual(stock(m), PLEIN, JSON.stringify(panne));
  }
});

test('le temps écoulé coupe l’envoi, la suite reprend ; un verrou tenu empêche deux envois', async () => {
  const m = monde();
  assert.match((await envoyer({ budgetMs: -1 })).quoi, /temps/);
  assert.equal((await envoyer()).quoi, 'envoyé');
  assert.deepEqual(stock(m), PLEIN);
  const n = monde({}, { nolio_envois: [{ plan_id: 'p1', semaine: 'vendu:verrou', seances: [], envoye_le: new Date().toISOString() }] });
  assert.equal((await envoyer()).quoi, 'envoi déjà en cours');
  assert.equal(n.appels.length, 0);
  n.tables.nolio_envois[0].envoye_le = new Date(Date.now() - 7 * 60_000).toISOString();
  assert.equal((await envoyer()).quoi, 'envoyé');
});

test('688 : un bandeau déjà posé est gardé, le nôtre ne part pas ; aucun DELETE, jamais', async () => {
  const m = monde();
  m.pannes.push({ si: (methode, r, c) => r === 'planned/cycles/' && methode === 'POST' && c.date_start === '2027-02-15', statut: 409 });
  assert.equal((await envoyer()).quoi, 'envoyé');
  assert.equal(stock(m).cycles, 1);
  await envoyer();
  assert.equal(stock(m).cycles, 1);
  assert.ok(m.appels.every((a) => a.methode !== 'DELETE'));
  for (const f of ['planVenduEnvoi', 'planVenduCibles', 'planVenduNutrition']) {
    const code = readFileSync(`${RACINE}lib/app/${f}.ts`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.doesNotMatch(code, /'DELETE'|libererLaSemaine|reprogrammerSortie/);
  }
  const ecriture = readFileSync(`${RACINE}lib/app/ecriture.ts`, 'utf8');
  const rangement = ecriture.slice(ecriture.indexOf('export async function rangerAcheteurVendu'), ecriture.indexOf('// Prévenir le coach (P4)'));
  assert.doesNotMatch(rangement, /'DELETE'|libererLaSemaine|reprogrammerSortie/);
});

test('un refus sur un élément n’arrête pas les autres ; il se retente, le coach prévenu une fois', async () => {
  const m = monde();
  m.pannes.push({ si: (methode, r, c) => methode === 'POST' && c?.name === 'Séance S1-mardi', statut: 400, toujours: true });
  assert.equal((await envoyer()).quoi, 'envoyé, avec des refus');
  assert.equal(stock(m).trainings, 2);
  assert.equal(m.tables.plans[0].donnees.vendu.envoi.etat, 'en_cours');
  await envoyer();
  assert.equal(m.alertes.length, 1);
  m.pannes = [];
  assert.equal((await envoyer()).quoi, 'envoyé');
  assert.deepEqual(stock(m), PLEIN);
});

const TESTS_VC = { vc: { efforts: [{ duree_s: 180, distance_m: 900 }, { duree_s: 720, distance_m: 3000 }], vc_ms: 3.9, d_prime_m: 180, le: '2027-02-13' } };

test('689 : après un test, les cibles aux séances à venir, sans toucher au texte ; la retouchée reste', async () => {
  const m = monde();
  await envoyer();
  assert.equal(await C.mettreAJourLesCibles('p1', { aujourdhui: AUJOURDHUI }), null);
  m.tables.profils_gratuits.push({ compte_id: 'c1', tests: { ...TESTS_VC, fc2: { fc_seuil2: 168, le: '2027-02-13' } } });
  // La séance S2 est retouchée par l'acheteur : son nom change, sa révision aussi.
  Object.assign(m.nolio['planned/trainings/'].find((x) => x.name === 'Séance S2-mardi'), { name: 'Mon footing', revision: 'sienne' });
  m.appels.length = 0;
  const r = await C.mettreAJourLesCibles('p1', { aujourdhui: AUJOURDHUI });
  assert.equal(r.poses, 1);
  const s = m.nolio['planned/trainings/'].find((x) => x.name === 'Séance S1-mardi');
  assert.equal(s.workout[0].steps[0].targets[0].metric, 'VITESSECRITIQUERUNNING');
  assert.equal(s.description_html, '<p>Texte</p>');
  const patch = m.appels.filter((a) => a.methode === 'PATCH' && a.chemin.startsWith('planned/'));
  assert.deepEqual(patch.map((a) => Object.keys(a.corps)), [['workout']]);
  assert.ok(patch[0].entetes['If-Match']);
  assert.deepEqual(m.nolio['planned/trainings/'].find((x) => x.name === 'Mon footing').workout[0].steps[0].targets, [{ type: 'rpe', rpe: 3 }]);
  // Ses zones et ses métriques écrites une fois ; la retouchée ne revient pas à la charge en PATCH.
  assert.ok(m.appels.some((a) => a.chemin.startsWith('settings/zones')));
  m.appels.length = 0;
  await C.mettreAJourLesCibles('p1', { aujourdhui: AUJOURDHUI });
  assert.ok(!m.appels.some((a) => a.methode === 'PATCH' || a.chemin.startsWith('settings/zones')));
  assert.ok(m.appels.every((a) => a.methode !== 'DELETE'));
});

test('689 : une séance seulement déplacée garde son contenu et reçoit ses cibles ; une supprimée n’est pas reposée', async () => {
  const m = monde();
  await envoyer();
  const t = m.nolio['planned/trainings/'];
  Object.assign(t.find((x) => x.name === 'Séance S1-mardi'), { date_start: '2027-02-18', revision: 'déplacée' });
  m.nolio['planned/trainings/'] = t.filter((x) => x.name !== 'Séance S2-mardi');
  m.tables.profils_gratuits.push({ compte_id: 'c1', tests: { ...TESTS_VC, fc2: { fc_seuil2: 168, le: '2027-02-13' } } });
  const avant = posts(m).length;
  assert.equal((await C.mettreAJourLesCibles('p1', { aujourdhui: AUJOURDHUI })).poses, 1);
  assert.equal(posts(m).length, avant);
});

test('des tests faits avant l’envoi : les cibles partent d’emblée, les zones à la suite ; la nuit reprend tout', async () => {
  const m = monde({}, { profils_gratuits: [{ compte_id: 'c1', tests: TESTS_VC }] });
  const comptes = await E.envoyerLesPlansVendus(100_000, AUJOURDHUI);
  assert.equal(comptes[0].quoi, 'envoyé');
  const s = m.nolio['planned/trainings/'].find((x) => x.name === 'Séance S1-mardi');
  assert.equal(s.workout[0].steps[0].targets[0].metric, 'VITESSECRITIQUERUNNING');
  assert.ok(m.tables.plans[0].donnees.vendu.envoi.profil.startsWith('3.9'));
  assert.deepEqual(await E.envoyerLesPlansVendus(100_000, AUJOURDHUI), []);
});

test('les branchements : invitation de l’acheteur, adhésion, nuit, tests de l’app', () => {
  const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');
  assert.match(lire('app/api/nolio/webhook/route.ts'), /after\(partir\)/);
  assert.match(lire('app/api/plans/actualiser/route.ts'), /await envoyerLesPlansVendus\(/);
  assert.equal((lire('lib/app/actionsGratuit.ts').match(/await cibler\(/g) ?? []).length, 2);
  const e = lire('lib/app/ecriture.ts');
  const invit = e.slice(e.indexOf('export async function inviterAcheteur'), e.indexOf('export async function reinviter'));
  assert.doesNotMatch(invit, /demarrerObjectif/);
  assert.match(lire('lib/app/actionsCourses.ts'), /apresUneStrategie\(acces\.compteId/);
});

test('arrêtée pendant ou avant l’envoi : plus rien ne part', async () => {
  const arret = () => ({ donnees: { athlete: { nom: 'Camille' }, course: {}, vendu: { plan: PLAN, arretee_le: '2027-02-12T10:00:00Z' } } });
  let m = monde(arret());
  assert.equal((await envoyer()).quoi, 'préparation arrêtée');
  assert.equal(m.appels.length, 0);
  // Arrêtée après la première séance posée : la suivante ne part pas, et la marque n'est pas effacée.
  m = monde();
  m.pannes.push({ si: (methode, route) => {
    if (methode === 'POST' && route === 'planned/trainings/') m.tables.plans[0].donnees.vendu.arretee_le = 'maintenant';
    return false;
  }, toujours: true });
  assert.equal((await envoyer()).quoi, 'préparation arrêtée');
  assert.equal(m.nolio['planned/trainings/'].length, 1);
  assert.equal(m.tables.plans[0].donnees.vendu.arretee_le, 'maintenant');
});

// ─── La nutrition suit la stratégie gardée (707) ───────────────────────────

const STRATEGIE = { entrees: { heures: '4', minutes: '00', niveau: 'exp', intestin: 'oui' }, le: '2027-02-12',
  cartes: [['Glucides', '60 à 70 g'], ['Boisson', '500 à 700 mL'], ['Sodium', 'Rien'], ['Caféine', '150 à 200 mg']]
    .map(([nom, valeur]) => ({ nom, valeur, sous: nom === 'Caféine' ? 'une heure avant' : 'par heure' })) };
const FICHE = { id: 'f1', compte_id: 'c1', course_date: '2027-02-28', strategie: STRATEGIE, maj_le: '2027-02-12T09:00:00Z' };
const texte = (g) => `<p>Cours. Nutrition : ${g} g par heure.</p>`;
const planSL = () => ({ course: PLAN.course, semaines: [1, 2].map((n) => {
  const date = n === 1 ? '2027-02-21' : '2027-02-27';
  const x = seance(`S${n}-dimanche`, date, 'FCSEUIL2');
  return { numero: n, seances: [{ id: x.id, texte: 'Cours. Nutrition : 30 g par heure.', glucides_g_h: [30, 30] }],
    nolio: { cycle: null, notes: [], seances: [{ ...x, nolio: { ...x.nolio, description_html: texte(30) } }] } };
}) });
const mondeSL = (tables) => monde({ donnees: { athlete: { nom: 'Camille' }, course: {}, vendu: { plan: planSL() } } }, tables);
// Le moteur en faux : les deux sorties longues récrites à `g` grammes.
function moteur(g = 40) {
  const appels = [];
  globalThis.fetch = async (url, options) => {
    const corps = JSON.parse(options.body);
    appels.push({ route: new URL(url).pathname, corps });
    const seances = corps.plan.semaines.flatMap((s) => s.nolio.seances).map((x) => ({ id: x.id, date: x.nolio.date_start,
      texte: `Cours. Nutrition : ${g} g par heure.`, glucides_g_h: [g, g], nolio: { ...x.nolio, description_html: texte(g) } }));
    return new Response(JSON.stringify({ seances }), { status: 200 });
  };
  return appels;
}
const N = await import(`${RACINE}lib/app/planVenduNutrition.ts`);
const nutrition = () => N.mettreAJourLaNutrition('p1', { aujourdhui: AUJOURDHUI });
const sorties = (m) => m.nolio['planned/trainings/'].toSorted((a, b) => a.date_start.localeCompare(b.date_start));
const patchs = (m) => m.appels.filter((a) => a.methode === 'PATCH' && a.chemin.startsWith('planned/'));

test('707 : une stratégie gardée récrit la description seule des sorties longues à venir, une fois', async () => {
  const appels = moteur();
  const m = mondeSL();
  await envoyer();
  assert.equal(await nutrition(), null);
  assert.equal(appels.length, 0);
  m.tables.courses_gratuites = [FICHE, { ...FICHE, id: 'autre', course_date: '2027-05-01' }];
  m.appels.length = 0;
  assert.equal((await nutrition()).poses, 2);
  assert.equal(appels[0].route, '/v1/plan-vendu/nutrition');
  assert.equal(appels[0].corps.a_partir_du, '2027-02-13');
  assert.deepEqual(appels[0].corps.strategie, { niveau: 'exp', intestin: 'oui', boisson_ml_h: [500, 700], cafeine_mg: [150, 200], cafeine_moment: 'une heure avant' });
  assert.deepEqual(patchs(m).map((a) => Object.keys(a.corps)), [['description_html'], ['description_html']]);
  assert.ok(patchs(m).every((a) => a.entetes['If-Match']));
  assert.ok(sorties(m).every((s) => s.description_html === texte(40) && s.date_start && s.workout.length));
  const garde = m.tables.plans[0].donnees.vendu.plan.semaines[0];
  assert.deepEqual(garde.seances[0].glucides_g_h, [40, 40]);
  assert.equal(garde.nolio.seances[0].nolio.description_html, texte(40));
  m.appels.length = 0;
  assert.equal(await nutrition(), null);
  assert.equal(m.appels.length, 0);
  assert.equal(appels.length, 1);
});

test('707 : texte ou étapes retouchés, supprimée : tout reste comme il l’a laissé, sans DELETE ni repose', async () => {
  moteur();
  const m = mondeSL();
  await envoyer();
  const [s1, s2] = sorties(m);
  Object.assign(s1, { description_html: '<p>Ma note à moi.</p>', revision: 'sienne' });
  m.nolio['planned/trainings/'] = m.nolio['planned/trainings/'].filter((x) => x.id !== s2.id);
  m.tables.courses_gratuites = [FICHE];
  m.appels.length = 0;
  assert.equal((await nutrition()).poses, 0);
  assert.equal(patchs(m).length, 0);
  assert.equal(s1.description_html, '<p>Ma note à moi.</p>');
  assert.ok(m.appels.every((a) => !['DELETE', 'POST'].includes(a.methode)));
  const n = mondeSL();
  await envoyer();
  sorties(n)[0].workout = [];
  sorties(n)[0].revision = 'sienne';
  n.tables.courses_gratuites = [FICHE];
  assert.equal((await nutrition()).poses, 1);
  assert.equal(sorties(n)[0].description_html, texte(30));
});

test('707 : un quota laisse le reste à la nuit, sans rappeler le moteur ; les cibles d’abord ne masquent pas sa retouche', async () => {
  const appels = moteur();
  const m = mondeSL();
  await envoyer();
  Object.assign(sorties(m)[0], { description_html: '<p>Ma note à moi.</p>', revision: 'sienne' });
  m.tables.profils_gratuits.push({ compte_id: 'c1', tests: { fc2: { fc_seuil2: 168, le: '2027-02-13' } } });
  await C.mettreAJourLesCibles('p1', { aujourdhui: AUJOURDHUI });
  m.tables.courses_gratuites = [FICHE];
  m.pannes.push({ si: (methode) => methode === 'PATCH', statut: 429 });
  assert.equal((await nutrition()).poses, 0);
  const comptes = await E.envoyerLesPlansVendus(100_000, AUJOURDHUI);
  assert.equal(comptes[0].poses, 1);
  assert.equal(appels.length, 1);
  assert.equal(sorties(m)[0].description_html, '<p>Ma note à moi.</p>');
  assert.equal(sorties(m)[1].description_html, texte(40));
});

test('707 : gardée avant l’envoi, la stratégie part d’emblée, même avant l’adhésion à l’équipe', async () => {
  moteur();
  const m = mondeSL({ courses_gratuites: [FICHE] });
  await envoyer();
  assert.ok(sorties(m).every((s) => s.description_html === texte(40)));
  assert.equal(patchs(m).length, 0);
  const n = monde({ nolio_statut: 'invite', donnees: { athlete: {}, course: {}, vendu: { plan: planSL() } } }, { courses_gratuites: [FICHE] });
  assert.equal((await nutrition()).quoi, 'nutrition à jour');
  assert.equal(n.appels.length, 0);
  assert.ok(n.tables.plans[0].donnees.vendu.nutrition);
});

const LIGNE = { FCSEUIL2: '<p>Sans test de FC au seuil 2, cours au ressenti.</p>', VITESSECRITIQUERUNNING: '<p>Sans test de vitesse critique, cours au ressenti.</p>' };
const avecLigne = (s) => ({ ...s, sans_test: { [s.metriques[0]]: LIGNE[s.metriques[0]] } });
const planSansTest = () => ({ ...PLAN, semaines: PLAN.semaines.map((s) => ({ ...s, nolio: { ...s.nolio,
  seances: s.nolio.seances.map((x) => (x.metriques.length ? avecLigne(x) : { ...x, sans_test: {} })) } })) });
const seanceNommee = (m, nom) => m.nolio['planned/trainings/'].find((x) => x.name === nom);
const TOUS = { ...TESTS_VC, fc2: { fc_seuil2: 168, le: '2027-02-13' } };

test('714 : la ligne « Sans test » part tant que la valeur manque, puis s’en va avec l’arrivée de la cible', async () => {
  const m = monde({ donnees: { athlete: { nom: 'Camille' }, course: {}, vendu: { plan: planSansTest() } } });
  await envoyer();
  assert.equal(seanceNommee(m, 'Séance S1-mardi').description_html, `<p>Texte</p>${LIGNE.VITESSECRITIQUERUNNING}`);
  assert.equal(seanceNommee(m, 'Renfo').description_html, undefined);
  // Il retouche le texte de la S2 : il le garde, la cible arrive quand même.
  Object.assign(seanceNommee(m, 'Séance S2-mardi'), { description_html: '<p>Ma note.</p>', revision: 'sienne' });
  m.tables.profils_gratuits.push({ compte_id: 'c1', tests: TOUS });
  m.appels.length = 0;
  assert.equal((await C.mettreAJourLesCibles('p1', { aujourdhui: AUJOURDHUI })).poses, 2);
  assert.equal(seanceNommee(m, 'Séance S1-mardi').description_html, '<p>Texte</p>');
  assert.equal(seanceNommee(m, 'Séance S2-mardi').description_html, '<p>Ma note.</p>');
  assert.equal(seanceNommee(m, 'Séance S2-mardi').workout[0].steps[0].targets[0].metric, 'FCSEUIL2');
  m.appels.length = 0;
  await C.mettreAJourLesCibles('p1', { aujourdhui: AUJOURDHUI });
  assert.ok(!m.appels.some((a) => a.methode === 'PATCH'));
});

test('714 : la nutrition récrite garde la ligne selon les mêmes valeurs, et ne la prend pas pour une retouche', async () => {
  moteur();
  const plan = planSL();
  for (const s of plan.semaines) s.nolio.seances = s.nolio.seances.map(avecLigne);
  const m = monde({ donnees: { athlete: { nom: 'Camille' }, course: {}, vendu: { plan } } });
  await envoyer();
  assert.equal(await nutrition(), null);
  m.tables.courses_gratuites = [FICHE];
  assert.equal((await nutrition()).poses, 2);
  assert.ok(sorties(m).every((s) => s.description_html === `${texte(40)}${LIGNE.FCSEUIL2}`));
  assert.equal(await nutrition(), null);
});

test('un plan réécrit remplace ce que le site avait posé, et seulement cela ; la course reste', async () => {
  const m = monde();
  await envoyer();
  m.nolio['planned/trainings/'].push({ id: 'a-lui', name: 'Sa sortie', date_start: '2027-02-18' });
  const nouveau = structuredClone(PLAN);
  nouveau.semaines[0].nolio.seances[0].nolio.name = 'Séance réécrite';
  Object.assign(m.tables.plans[0].donnees.vendu, { plan: nouveau, remplacer: 'x1' });
  assert.equal((await envoyer()).quoi, 'envoyé');
  const noms = m.nolio['planned/trainings/'].map((x) => x.name).sort();
  assert.deepEqual(noms, ['Renfo', 'Sa sortie', 'Séance S2-mardi', 'Séance réécrite'].sort());
  assert.equal(m.nolio['planned/competitions/'].length, 1);
  assert.equal(m.tables.plans[0].donnees.vendu.remplacer, null);
  assert.equal((await envoyer()).quoi, 'déjà envoyé');
});

test('un retrait qui échoue : rien n’est reposé, la marque reste pour la reprise', async () => {
  const m = monde();
  await envoyer();
  m.tables.plans[0].donnees.vendu.remplacer = 'x2';
  m.retraitEnEchec = 'Nolio a refusé une séance (503).';
  const avant = posts(m).length;
  assert.equal((await envoyer()).quoi, 'à reprendre (retrait de l’ancien plan)');
  assert.equal(posts(m).length, avant);
  assert.equal(m.tables.plans[0].donnees.vendu.remplacer, 'x2');
});
