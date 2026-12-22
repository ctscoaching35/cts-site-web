#!/usr/bin/env node
/**
 * LES CORRECTIONS DU MOTEUR DANS UN PLAN DE COACHING DÉJÀ ENVOYÉ (772, 773) : à partir du lundi qui suit, seulement sur une séance prouvée
 * intacte, rien de supprimé ni de déplacé, rien sans changement de version. Un coaché inventé, un faux Nolio, un faux moteur, sans réseau.
 *
 *   node --test scripts/test-plan-coaching-corrections.mjs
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
const C = await import(`${RACINE}lib/app/planCoachingCorrections.ts`);
const P = await import(`${RACINE}lib/app/planCoachingCorrectionsPur.ts`);

// Le plan : S1 la semaine du 15/02 (en cours au passage du 21/02), S2 du 22/02, S3 du 01/03. La séance porte son jour.
const JOURS = { 'S1-mardi': '2027-02-16', 'S1-jeudi': '2027-02-18', 'S2-mardi': '2027-02-23', 'S2-jeudi': '2027-02-25', 'S3-mardi': '2027-03-02', 'S3-jeudi': '2027-03-04' };
const seance = (id, texte = 'v1', date = JOURS[id]) => ({ id, famille: 'seuil1', metriques: [], nolio: { name: `Séance ${id}`, sport: 'spt_a', date_start: date,
  duration: { value: 600, unit: 's' }, rpe: 3, show_rpe: true, color: '#000000', description_html: `<p>${texte}</p>`,
  workout: [{ kind: 'step', intensity: 'work', duration: { value: texte === 'v1' ? 600 : 900, unit: 's' }, targets: [{ type: 'rpe', rpe: 3 }] }] } });
const note = (date, texte = 'v1') => ({ moment: 'repos', note: { name: 'Repos', date_start: date, color: '#111111', note_type: 'rest', description: texte } });
const planDe = (texte, ids = Object.keys(JOURS)) => ({ coaching: true, date_debut: '2027-02-15', course: { nom: 'Trail inventé', date: '2027-03-14', distance_km: 20, dplus_m: 500 },
  semaines: [1, 2, 3].map((n) => ({ numero: n, nolio: { cycle: null, seances: ids.filter((i) => i.startsWith(`S${n}-`)).map((i) => seance(i, texte)),
    notes: [note(['2027-02-17', '2027-02-24', '2027-03-03'][n - 1], texte)] } })) });
const garde = (texte = 'v1', suite = {}) => ({ ...planDe(texte), genere_le: '2027-02-10', version_moteur: '10.3', saisie: {}, questionnaire: { date_debut: '2027-02-15', sl_actuelle_min: 100 }, ...suite });
const monde = (suite = {}) => M.nouveauMonde({
  plans: [{ id: 'p1', compte_id: 'compte', course_date: '2027-03-14', course_nom: 'Trail inventé', schema: 1, nolio_statut: 'actif', nolio_athlete_id: null, intake: {}, parametres: null, donnees: null }],
  plans_coaching: [{ plan_id: 'p1', donnees: garde('v1', suite) }], coaching: [{ plan_id: 'p1', athlete_id: 'a1', coach_id: 'coach1' }],
  athletes_coaches: [{ id: 'a1', nom: 'Coaché Inventé', profil: {}, nolio_athlete_id: 'usr_a' }] });

// Le faux moteur : ce que `moteur` dit ; les questions posées sont gardées.
let moteur;
let demandes;
globalThis.fetch = async (url, o) => {
  if (String(url).endsWith('/v1/config')) return { ok: true, status: 200, json: async () => ({ version_moteur: moteur.version }) };
  assert.ok(String(url).endsWith('/v1/plan-coaching'), String(url));
  demandes.push(JSON.parse(o.body));
  return moteur.refus
    ? { status: 422, json: async () => ({ refus: [moteur.refus] }) }
    : { status: 200, json: async () => ({ plan: structuredClone(moteur.plan), version_moteur: moteur.version }) };
};
// Un coaché dont le plan est parti le 10/02, puis le moteur passé en 10.4 avec `plan`.
async function envoye(plan = planDe('v2'), suite = {}) {
  const m = monde(suite);
  moteur = { version: '10.4', plan };
  demandes = [];
  const r = await E.envoyerLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', aujourdhui: '2027-02-10' });
  assert.equal(r.fini, true, r.message);
  m.appels.length = 0;
  return m;
}
const DIMANCHE = '2027-02-21';
const passer = (o = {}) => C.corrigerUnPlan({ planId: 'p1', aujourdhui: DIMANCHE, ...o });
const dans = (m, id) => m.nolio['planned/trainings/'].find((x) => x.name === `Séance ${id}`);
const ecritures = (m) => m.appels.filter((a) => a.methode !== 'GET' && a.chemin.startsWith('planned/'));
const corrigees = (m) => ['S1-mardi', 'S1-jeudi', 'S2-mardi', 'S2-jeudi', 'S3-mardi', 'S3-jeudi'].filter((i) => dans(m, i)?.description_html === '<p>v2</p>');
const mail = (m) => m.mails?.map((x) => x.texte).join('\n') ?? '';
const gardee = (m) => m.tables.plans_coaching[0].donnees;

test('le lundi qui suit : jamais la semaine en cours, même un lundi', () => {
  assert.equal(P.lundiSuivant('2027-02-21'), '2027-02-22');
  assert.equal(P.lundiSuivant('2027-02-22'), '2027-03-01');
  assert.equal(P.lundiSuivant('2027-02-24'), '2027-03-01');
});

test('séances intactes : corrigées à partir de lundi, la semaine en cours inchangée, If-Match, aucun DELETE, e-mail au nom du coaché', async () => {
  const m = await envoye();
  const r = await passer();
  assert.equal(r.quoi, 'corrigé', r.message);
  assert.deepEqual(corrigees(m), ['S2-mardi', 'S2-jeudi', 'S3-mardi', 'S3-jeudi']);
  assert.ok(ecritures(m).every((a) => a.methode === 'PATCH' && a.entetes['If-Match']));
  // Seuls les champs changés partent ; jamais la date.
  assert.ok(ecritures(m).every((a) => Object.keys(a.corps).sort().join() === 'description_html,workout'), JSON.stringify(ecritures(m)[0].corps));
  // Rejoué avec le questionnaire gardé et le jour d'écriture d'origine.
  assert.deepEqual(demandes[0], { questionnaire: gardee(m).questionnaire, date_ecriture: '2027-02-10' });
  assert.match(mail(m), /Coaché Inventé/);
  assert.match(mail(m), /mardi 23 février : Séance S2-mardi/);
  assert.doesNotMatch(mail(m), /\bp1\b/);
  assert.equal(m.mails[0].coachId, 'coach1');
  assert.equal(gardee(m).version_moteur, '10.4');
  assert.equal(gardee(m).envoi.etat, 'fait');
  // Les notes changées ne sont pas réécrites, mais dites.
  assert.match(mail(m), /note\(s\) ou bandeau\(x\) changés/);
  m.appels.length = 0;
  assert.equal((await passer()).quoi, 'à jour');
  assert.equal(m.appels.length, 0);
});

test('version identique : aucun appel à Nolio, aucun rejeu, aucun e-mail', async () => {
  const m = await envoye();
  moteur.version = '10.3';
  assert.equal((await passer()).quoi, 'à jour');
  assert.deepEqual(await C.corrigerLesPlans({ aujourdhui: DIMANCHE }), []);
  assert.equal(m.appels.length, 0);
  assert.equal(demandes.length, 0);
  assert.equal(mail(m), '');
});

test('une version plus haute mais une séance identique : rien n’est écrit', async () => {
  const m = await envoye(planDe('v1'));
  assert.equal((await passer()).quoi, 'corrigé');
  assert.equal(ecritures(m).length, 0);
  assert.equal(gardee(m).version_moteur, '10.4');
});

test('modifiée, déplacée, supprimée : laissées comme il les a laissées, jamais reposées ; les autres de la semaine sont corrigées', async () => {
  const m = await envoye();
  Object.assign(dans(m, 'S2-mardi'), { description_html: '<p>à moi</p>', revision: 'x1' });
  Object.assign(dans(m, 'S3-mardi'), { date_start: '2027-03-05', revision: 'x2' });
  m.nolio['planned/trainings/'] = m.nolio['planned/trainings/'].filter((x) => x.name !== 'Séance S3-jeudi');
  await passer();
  assert.equal(dans(m, 'S2-mardi').description_html, '<p>à moi</p>');
  assert.equal(dans(m, 'S3-mardi').date_start, '2027-03-05');
  assert.equal(dans(m, 'S3-mardi').description_html, '<p>v1</p>');
  assert.equal(dans(m, 'S3-jeudi'), undefined);
  assert.equal(dans(m, 'S2-jeudi').description_html, '<p>v2</p>');
  assert.ok(ecritures(m).every((a) => a.methode === 'PATCH'));
  assert.match(mail(m), /Séance S2-mardi \(modifiée ou déplacée par toi\)/);
  assert.match(mail(m), /Séance S3-jeudi \(absente de Nolio/);
});

test('une retouche faite entre la lecture et l’écriture (409) reste', async () => {
  const m = await envoye();
  m.pannes.push({ si: (methode) => methode === 'PATCH', statut: 409 });
  await passer();
  assert.match(mail(m), /modifiée ou déplacée par toi/);
  assert.equal(corrigees(m).length, 3);
});

test('une pose sans révision : rien ne la prouve intacte, elle reste', async () => {
  const m = await envoye();
  for (const l of m.tables.nolio_envois) for (const x of l.seances) if (x.jour_id === 'S2-mardi') x.revision = null;
  await passer();
  assert.equal(dans(m, 'S2-mardi').description_html, '<p>v1</p>');
  assert.match(mail(m), /ne peut pas prouver/);
});

test('une séance ajoutée par le coach n’est jamais touchée ; sa semaine ne reçoit aucun ajout, l’autre si', async () => {
  const m = await envoye(planDe('v2', [...Object.keys(JOURS), 'S2-samedi', 'S3-samedi']));
  moteur.plan.semaines.forEach((s) => s.nolio.seances.forEach((x) => { if (x.id.endsWith('samedi')) x.nolio.date_start = x.id === 'S2-samedi' ? '2027-02-27' : '2027-03-06'; }));
  const sienne = { id: 'sien', name: 'Sa séance à la main', date_start: '2027-02-26', revision: 'z', description_html: '<p>mienne</p>' };
  m.nolio['planned/trainings/'].push(structuredClone(sienne));
  await passer();
  assert.deepEqual(m.nolio['planned/trainings/'].find((x) => x.id === 'sien'), sienne);
  assert.deepEqual(ecritures(m).filter((a) => a.methode === 'POST').map((a) => a.corps.name), ['Séance S3-samedi']);
  assert.equal(corrigees(m).length, 4);
  assert.match(mail(m), /Séance S2-samedi \(nouvelle dans la version du moteur : pas ajoutée\)/);
  // Écartée : « Reprendre l'envoi » ne la posera pas non plus.
  assert.ok(m.tables.nolio_envois.some((l) => l.seances.some((x) => x.jour_id === 'S2-samedi' && x.ecartee)));
});

// Un plan d'avant : sans questionnaire gardé ; `moteur` rejoue à la même version ce qu'on lui donne.
async function ancien(rejoue = planDe('v1'), version = '10.3') {
  const m = await envoye(rejoue, { questionnaire: undefined });
  moteur.version = version;
  return m;
}

test('sans questionnaire, moteur inchangé, rejeu identique (clés en désordre) : le questionnaire est gardé, rien dans Nolio, puis rien à refaire', async () => {
  const rejoue = planDe('v1');
  rejoue.semaines = rejoue.semaines.map((x) => Object.fromEntries(Object.entries(x).reverse()));
  const m = await ancien(rejoue);
  const bilans = await C.corrigerLesPlans({ aujourdhui: DIMANCHE });
  assert.equal(bilans[0].quoi, 'à jour', bilans[0].message);
  assert.deepEqual(gardee(m).questionnaire, demandes[0].questionnaire);
  assert.equal(gardee(m).version_moteur, '10.3');
  assert.equal(m.appels.length, 0);
  assert.match(mail(m), /Coaché Inventé[\s\S]*questionnaire est gardé/);
  assert.deepEqual(await C.corrigerLesPlans({ aujourdhui: DIMANCHE }), []);
  assert.equal(m.mails.length, 1);
});

test('sans questionnaire, moteur inchangé, rejeu différent : rien n’est gardé, l’e-mail le dit', async () => {
  const m = await ancien(planDe('v2'));
  assert.equal((await passer()).quoi, 'sans questionnaire');
  assert.equal(gardee(m).questionnaire, undefined);
  assert.equal(m.appels.length, 0);
  assert.match(mail(m), /ne redonne pas le plan envoyé/);
});

test('sans questionnaire, moteur changé : aucun rejeu, aucune écriture, l’e-mail le dit', async () => {
  const m = await ancien(planDe('v1'), '10.4');
  const avant = structuredClone(gardee(m));
  assert.equal((await passer()).quoi, 'sans questionnaire');
  assert.equal(demandes.length, 0);
  assert.equal(m.appels.length, 0);
  assert.deepEqual(gardee(m), avant);
  assert.match(mail(m), /de 10\.3 à 10\.4/);
});

test('profil changé ET moteur changé : aucune écriture dans Nolio', async () => {
  const m = await ancien(planDe('v2'), '10.4');
  m.tables.athletes_coaches[0].profil = { cote_min: 30, critere_intensite: 'regulier' };
  const nolio = structuredClone(m.nolio);
  await passer();
  await C.corrigerLesPlans({ aujourdhui: DIMANCHE });
  assert.equal(m.appels.length, 0);
  assert.deepEqual(m.nolio, nolio);
  assert.equal(gardee(m).version_moteur, '10.3');
});

test('une séance que la nouvelle version n’écrit plus : gardée, nommée, et sa remplaçante n’est pas ajoutée en double', async () => {
  const m = await envoye(planDe('v2', ['S1-mardi', 'S1-jeudi', 'S2-mardi', 'S2-samedi', 'S3-mardi', 'S3-jeudi']));
  moteur.plan.semaines[1].nolio.seances.at(-1).nolio.date_start = '2027-02-27';
  await passer();
  assert.equal(dans(m, 'S2-jeudi').description_html, '<p>v1</p>');
  assert.equal(dans(m, 'S2-samedi'), undefined);
  assert.equal(ecritures(m).filter((a) => a.methode !== 'PATCH').length, 0);
  assert.match(mail(m), /Séance S2-jeudi \(la nouvelle version ne l’écrit plus/);
});

test('refusée par Nolio à l’envoi : reposée si sa semaine est intacte', async () => {
  const m = monde();
  moteur = { version: '10.4', plan: planDe('v2') };
  demandes = [];
  m.pannes.push({ si: (methode, route, corps) => methode === 'POST' && corps.name === 'Séance S2-mardi', statut: 400, toujours: true });
  await E.envoyerLePlanDeCoaching({ coachId: 'coach1', planId: 'p1', aujourdhui: '2027-02-10' });
  assert.equal(dans(m, 'S2-mardi'), undefined);
  m.pannes.length = 0;
  await passer();
  assert.equal(dans(m, 'S2-mardi').description_html, '<p>v2</p>');
  assert.match(mail(m), /Reposé après un refus de Nolio :\n- mardi 23 février : Séance S2-mardi/);
  assert.equal(gardee(m).envoi.etat, 'fait');
});

test('refus du moteur : rien n’est écrit, l’e-mail le dit, le plan gardé ne bouge pas', async () => {
  const m = await envoye();
  moteur.refus = { code: 'sl_sous_la_minimale', champ: 'sl_actuelle_min', message: 'Pars d’au moins 1 h 50.' };
  const avant = structuredClone(gardee(m));
  assert.equal((await passer()).quoi, 'refus du moteur');
  assert.equal(m.appels.length, 0);
  assert.deepEqual(gardee(m), avant);
  assert.match(mail(m), /Coaché Inventé[\s\S]*1 h 50[\s\S]*Rien n’a été écrit/);
});

test('quota au milieu : arrêt propre, puis reprise sans rien refaire', async () => {
  const m = await envoye();
  let n = 0;
  m.pannes.push({ si: (methode) => methode === 'PATCH' && ++n === 3, statut: 429 });
  assert.equal((await passer()).quoi, 'à reprendre');
  assert.equal(corrigees(m).length, 2);
  assert.equal(gardee(m).version_moteur, '10.3');
  assert.match(mail(m), /Arrêté avant la fin/);
  assert.ok(!m.tables.nolio_envois.some((x) => x.semaine === 'vendu:verrou'));
  m.appels.length = 0;
  assert.equal((await passer()).quoi, 'corrigé');
  assert.equal(ecritures(m).length, 2);
  assert.equal(corrigees(m).length, 4);
  assert.equal(gardee(m).version_moteur, '10.4');
});

test('un autre coach, ou une lecture de Nolio en échec : rien n’est écrit', async () => {
  const m = await envoye();
  assert.equal((await passer({ coachId: 'autre' })).quoi, 'rien à faire');
  assert.equal(m.appels.length, 0);
  M.monde().nolio['planned/trainings/'] = null;
  Object.defineProperty(M.monde().nolio, 'planned/trainings/', { get() { throw new Error('Nolio muet'); } });
  assert.equal((await passer()).quoi, 'à reprendre');
  assert.equal(ecritures(m).length, 0);
});

test('retouchée sans que Nolio change sa révision : le texte posé ne correspond plus, elle reste', async () => {
  const m = await envoye();
  dans(m, 'S2-mardi').description_html = '<p>ma retouche</p>';
  await passer();
  assert.equal(dans(m, 'S2-mardi').description_html, '<p>ma retouche</p>');
  assert.match(mail(m), /modifiée ou déplacée par toi/);
});
