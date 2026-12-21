#!/usr/bin/env node
/**
 * LES APPELS AU MOTEUR POUR LE PLAN D'UN COACHING : le questionnaire construit depuis le dossier, l'objectif et le coach, les deux routes
 * (doublure de fetch, aucun réseau), les refus en français pour le coach. Cas fictifs.
 *
 *   node --test scripts/test-plan-coaching-moteur.mjs
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try { return nextResolve(specifier, context); } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const P = await import(`${RACINE}lib/app/planCoachingMoteur.ts`);

const PROFIL = { critere_intensite: 'parfois', critere_denivele: 'regulier', cote_min: '6', tapis: 'non', jours_disponibles: ['mardi', 'jeudi', 'samedi', 'dimanche'],
  jour_sl: 'dimanche', freq_hebdo: '4', volume_hebdo_actuel: '5 h', trail_forts: 'x' };
const COURSE = { nom: 'Trail inventé', date: '2027-04-18', distance_km: '35', dplus_m: '1500', temps_cible: '5h30' };
const SAISIE = { terrain_sl: 'vallonne', date_debut: '2027-01-11', sl_actuelle_min: 100 };

function doublure(reponse) {
  const appels = [];
  const avant = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    appels.push({ url: String(url), corps: JSON.parse(init.body), entetes: init.headers });
    const r = typeof reponse === 'function' ? reponse(url) : reponse;
    if (r instanceof Error) throw r;
    return { status: r.statut, json: async () => r.corps };
  };
  return { appels, rendre: () => { globalThis.fetch = avant; } };
}

test('le questionnaire reprend le profil et la course, mappe dénivelé -> mécanique, sans sl_position ni duree_mois ni santé ni volume déclaré', () => {
  const { questionnaire: q, manquants } = P.questionnaireDeCoaching({ profil: PROFIL, course: COURSE, saisie: SAISIE });
  assert.deepEqual(manquants, []);
  assert.deepEqual(q, { course_nom: 'Trail inventé', date_course: '2027-04-18', distance_km: 35, dplus_m: 1500, temps_cible: '5h30',
    criteres: { intensite: 'parfois', mecanique: 'regulier' }, cote_min: 6, terrain_sl: 'vallonne', tapis: 'non',
    jours_disponibles: ['mardi', 'jeudi', 'samedi', 'dimanche'], freq_hebdo: 4, jour_sl: 'dimanche', sl_actuelle_min: 100, date_debut: '2027-01-11' });
  assert.ok(!('sl_position' in q) && !('duree_mois' in q) && !('volume_hebdo_actuel' in q) && !('trail_forts' in q));
});

test('ce que le coach saisit l’emporte sur le profil ; le renfo est facultatif et part quand il est donné', () => {
  const { questionnaire: q, facultatifs } = P.questionnaireDeCoaching({ profil: PROFIL, course: COURSE,
    saisie: { ...SAISIE, intensite: 'jamais', renfo: 'regulier', freq_hebdo: 5, cote_min: '3\'30', dmoins_m: 1400 } });
  assert.deepEqual(q.criteres, { intensite: 'jamais', mecanique: 'regulier', renfo: 'regulier' });
  assert.equal(q.freq_hebdo, 5);
  assert.equal(q.cote_min, 3.5);
  assert.equal(q.dmoins_m, 1400);
  assert.deepEqual(facultatifs.map((c) => c.champ), []);
  assert.deepEqual(P.questionnaireDeCoaching({ profil: PROFIL, course: COURSE, saisie: SAISIE }).facultatifs.map((c) => c.champ).sort(), ['criteres.renfo', 'dmoins_m']);
});

test('ce qui manque : la liste précise des champs qu’aucune donnée du site ne fournit, et ceux du profil encore vides', () => {
  const sans = P.questionnaireDeCoaching({ profil: {}, course: { nom: 'C', date: '2027-04-18', distance_km: null, dplus_m: null, temps_cible: null }, saisie: {} });
  assert.deepEqual(sans.manquants.map((c) => c.champ), ['distance_km', 'dplus_m', 'temps_cible', 'criteres.intensite', 'criteres.mecanique', 'cote_min',
    'terrain_sl', 'tapis', 'jours_disponibles', 'freq_hebdo', 'jour_sl', 'sl_actuelle_min', 'date_debut']);
  // Le profil complet laisse seulement ce que le site ne sait pas : le terrain des SL, la SL d'aujourd'hui, le jour de départ.
  const profilSeul = P.questionnaireDeCoaching({ profil: PROFIL, course: COURSE, saisie: {} });
  assert.deepEqual(profilSeul.manquants.map((c) => [c.champ, c.source]), [['terrain_sl', 'coach'], ['sl_actuelle_min', 'coach'], ['date_debut', 'coach']]);
  const minimale = P.questionnaireDeCoaching({ profil: PROFIL, course: COURSE, saisie: {}, pourLaSlMinimale: true });
  assert.deepEqual(minimale.manquants.map((c) => c.champ), ['terrain_sl', 'date_debut']);
  // Une réponse de critère hors des trois clés n'est pas envoyée : elle manque.
  const bizarre = P.questionnaireDeCoaching({ profil: { ...PROFIL, critere_intensite: 'souvent' }, course: COURSE, saisie: SAISIE });
  assert.deepEqual(bizarre.manquants.map((c) => c.champ), ['criteres.intensite']);
});

test('slMinimaleDuCoaching : la route, la clé, le corps ; 200 donne les minutes (ou null)', async () => {
  const d = doublure({ statut: 200, corps: { sl_minimale_min: 100, version_moteur: '10.3' } });
  try {
    const r = await P.slMinimaleDuCoaching({ course_nom: 'x' }, '2026-12-21');
    assert.deepEqual(r, { minutes: 100, version: '10.3' });
    assert.ok(d.appels[0].url.endsWith('/v1/plan-coaching/sl-minimale'));
    assert.deepEqual(d.appels[0].corps, { questionnaire: { course_nom: 'x' }, date_ecriture: '2026-12-21' });
  } finally { d.rendre(); }
  const n = doublure({ statut: 200, corps: { sl_minimale_min: null, version_moteur: '10.3' } });
  try { assert.deepEqual(await P.slMinimaleDuCoaching({}, '2026-12-21'), { minutes: null, version: '10.3' }); } finally { n.rendre(); }
});

test('genererPlanDeCoaching : le plan est rendu tel quel ; un 200 sans coaching:true est une erreur', async () => {
  const plan = { coaching: true, date_debut: '2027-01-11', semaines: [] };
  const d = doublure({ statut: 200, corps: { plan, version_moteur: '10.3' } });
  try {
    assert.deepEqual(await P.genererPlanDeCoaching({ a: 1 }, '2026-12-21'), { plan, version: '10.3' });
    assert.ok(d.appels[0].url.endsWith('/v1/plan-coaching'));
  } finally { d.rendre(); }
  const faux = doublure({ statut: 200, corps: { plan: { semaines: [] } } });
  try { await assert.rejects(P.genererPlanDeCoaching({}, '2026-12-21'), /erreur/); } finally { faux.rendre(); }
});

test('les refus 422 : en français pour le coach, avec le champ nommé, la minimale redonnée', async () => {
  const d = doublure({ statut: 422, corps: { refus: [
    { code: 'sl_sous_la_minimale', champ: 'sl_actuelle_min', message: 'Pour que le plan se construise, sa sortie longue de départ doit faire au moins 1 h 40 : pars de celle-ci ou plus haut.' },
    { code: 'debut_passe', champ: 'date_debut', message: 'Le jour de départ (01/12) est déjà passé : choisis aujourd’hui ou un jour à venir.' },
    { code: 'debut_apres_la_course', champ: 'date_debut', message: '…' },
    { code: 'reponse_manquante', champ: 'terrain_sl', message: 'x' },
    { code: 'reponse_hors_bornes', champ: 'freq_hebdo', message: 'Ton nombre de séances doit être un nombre entier.' },
    { code: 'course_passee', champ: 'date_course', message: 'Ta course est passée.' },
  ] } });
  try {
    const r = await P.genererPlanDeCoaching({}, '2026-12-21');
    assert.ok(P.estUnRefus(r));
    assert.deepEqual(r.refus.map((x) => x.code), ['sl_sous_la_minimale', 'debut_passe', 'debut_apres_la_course', 'reponse_manquante', 'reponse_hors_bornes', 'course_passee']);
    assert.match(r.refus[0].message, /au moins 1 h 40/);
    assert.equal(r.refus[3].message, 'Il manque le terrain des sorties longues.');
    assert.match(r.refus[4].message, /^Le nombre de séances par semaine : la valeur n’est pas admise/);
    assert.match(r.refus[5].message, /plus de plan à écrire/);
    assert.ok(r.texte.includes('Il manque le terrain des sorties longues.'));
    const s = await P.slMinimaleDuCoaching({}, '2026-12-21');
    assert.ok(P.estUnRefus(s));
  } finally { d.rendre(); }
  const vide = doublure({ statut: 422, corps: {} });
  try { assert.match((await P.genererPlanDeCoaching({}, '2026-12-21')).texte, /sans dire pourquoi/); } finally { vide.rendre(); }
});

test('moteur muet, 404 (pas encore en ligne), 500 : une erreur claire, jamais un faux plan', async () => {
  for (const [rep, motif] of [[new Error('coupé'), /ne répond pas/], [{ statut: 404, corps: null }, /ne connaît pas encore/], [{ statut: 500, corps: null }, /erreur/]]) {
    const d = doublure(rep);
    try {
      await assert.rejects(P.genererPlanDeCoaching({}, '2026-12-21'), motif);
      await assert.rejects(P.slMinimaleDuCoaching({}, '2026-12-21'), motif);
    } finally { d.rendre(); }
  }
});
