#!/usr/bin/env node
/**
 * L'APP, lot 1 (maquette validée par le coach le 30/11/2026) : la ligne de saison (tri, textes, saisie, lien http/https
 * seulement, fusion avec les dossiers), les actions du calendrier (compte gratuit et coaché, même app coupée, personne
 * d'autre ; sans la table, rien ne casse), les onglets du coaché, la migration, les photos sans métadonnées et les textes
 * interdits. Courses fictives ; sans réseau ni base.
 *
 *   node --test scripts/test-app-lot1.mjs
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-app-gratuite.mjs`).href;
const REMPLACES = ['/lib/app/contexte.ts', '/lib/app/demandes.ts', '/lib/app/demonstrationPorte.ts', '/lib/app/nolio.ts', '/lib/app/supabase.ts'];
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/^(next\/(headers|navigation|cache)|react)$/.test(specifier)) return { url: MONDE, shortCircuit: true };
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    let r;
    try {
      r = nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) r = nextResolve(`${specifier}.ts`, context);
      else throw e;
    }
    return REMPLACES.some((f) => r.url.endsWith(f)) ? { url: MONDE, shortCircuit: true } : r;
  },
});
const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');
const saison = await import(`${RACINE}lib/app/saison.ts`);
const onglets = await import(`${RACINE}lib/app/ongletsApp.ts`);

const JOUR = '2026-11-30';
const c = (nom, date, suite = {}) => ({ ...saison.COURSE_VIDE, cle: `s:${nom}`, source: 'saisie', nom, date, ...suite });

test('un lien : http ou https seulement', () => {
  assert.equal(saison.lienSur(''), null);
  assert.equal(saison.lienSur(' https://course.example/inscription '), 'https://course.example/inscription');
  assert.equal(saison.lienSur('http://course.example'), 'http://course.example/');
  for (const mauvais of ['javascript:alert(1)', 'data:text/html,x', 'ftp://x.example', 'course.example', `https://x.example/${'a'.repeat(600)}`]) {
    assert.equal(saison.lienSur(mauvais), false, mauvais);
  }
});

test('la prochaine course et la prochaine principale écartent « pas pris » et les passées', () => {
  const liste = [c('Passée', '2026-06-01', { principale: true }), c('Refusée', '2027-01-01', { principale: true, etat: 'paspris' }),
    c('Proche', '2027-02-01'), c('Grande', '2027-05-01', { principale: true })];
  assert.equal(saison.prochaine(liste, JOUR).nom, 'Proche');
  assert.equal(saison.prochainePrincipale(liste, JOUR).nom, 'Grande');
  assert.equal(saison.courues(liste, JOUR).length, 1);
  assert.equal(saison.resumeAVenir(liste, JOUR), '3 courses à venir, dont 2 principales');
  assert.equal(saison.resumeAVenir([], JOUR), 'Aucune course à venir');
  assert.equal(saison.frise(liste, JOUR).length, 12);
  assert.equal(saison.frise(liste, JOUR).filter((m) => m.ici).length, 1);
});

test('les temps et les rangs se lisent et s’écrivent', () => {
  for (const [brut, s] of [['4 h 02', 14520], ['4h02', 14520], ['4:02:30', 14550], ['52 min', 3120], ['', null], ['vite', false], ['4h75', false]]) {
    assert.equal(saison.lireTempsCourse(brut), s, brut);
  }
  assert.equal(saison.texteRang(1, 240), '1re place sur 240');
  assert.equal(saison.texteRang(61, null), '61e');
});

test('une course ajoutée : un nom, une date à venir ; l’ouverture seulement pour « à venir » et le tirage', () => {
  assert.equal(saison.lireNouvelle({ nom: ' ', date: '2027-01-01' }, JOUR).champ, 'nom');
  assert.equal(saison.lireNouvelle({ nom: 'A', date: '2026-11-29' }, JOUR).champ, 'date');
  assert.equal(saison.lireNouvelle({ nom: 'A', date: '2027-02-30' }, JOUR).champ, 'date');
  assert.equal(saison.lireNouvelle({ nom: 'A', date: '2027-01-01', lien: 'javascript:1' }, JOUR).champ, 'lien');
  const ok = saison.lireNouvelle({ nom: 'Trail fictif', date: '2027-01-01', km: '25', dplus: '800', principale: true, etat: 'dossard', ouverture: '2026-12-15T12:00' }, JOUR);
  assert.deepEqual(ok.colonnes, { nom: 'Trail fictif', course_date: '2027-01-01', distance_km: 25, dplus_m: 800, principale: true,
    inscription: 'dossard', ouverture_le: null, lien: null });
  assert.equal(saison.lireModification({ rang: 10, partants: 5 }).ok, false);
  assert.deepEqual(saison.lireModification({ etat: 'attente' }).colonnes, { inscription: 'attente' }, 'seuls les champs donnés changent');
});

test('un dossier déjà au calendrier ne s’affiche qu’une fois ; les autres ont leur fiche', () => {
  const ligne = { id: 'l1', nom: 'Reprise', course_date: '2027-03-01', distance_km: '20.00', dplus_m: 500, principale: true, inscription: 'dossard',
    ouverture_le: null, lien: 'javascript:alert(1)', temps_s: null, rang: null, partants: null, dossier_id: 'd1' };
  const dossiers = [{ id: 'd1', nom: 'Reprise', date: '2027-03-01', distance_km: 20, dplus_m: 500 },
    { id: 'd2', nom: 'Autre', date: '2027-04-01', distance_km: 10, dplus_m: 0 }, { id: 'd3', nom: 'Sans date', date: null, distance_km: null, dplus_m: null }];
  const r = saison.fusionner([ligne], dossiers);
  assert.deepEqual(r.courses.map((x) => x.cle), ['s:l1', 'd:d2']);
  assert.equal(r.courses[0].fiche, '/app/courses/d1');
  assert.equal(r.courses[0].km, 20);
  assert.equal(r.courses[0].lien, null, 'un lien douteux de la base ne s’affiche pas');
  assert.deepEqual(r.sansDate.map((x) => x.id), ['d3']);
});

test('une course saisie et un seul dossier à la même date : une seule ligne ; deux dossiers : rien n’est deviné', () => {
  const ligne = { id: 'l1', nom: 'Trail fictif', course_date: '2027-03-01', distance_km: null, dplus_m: null, principale: false, inscription: null,
    ouverture_le: null, lien: null, temps_s: null, rang: null, partants: null, dossier_id: null };
  const d = (id) => ({ id, nom: `Dossier ${id}`, date: '2027-03-01', distance_km: 20, dplus_m: 100 });
  assert.deepEqual(saison.fusionner([ligne], [d('a')]).courses.map((x) => [x.cle, x.fiche]), [['s:l1', '/app/courses/a']]);
  assert.equal(saison.fusionner([ligne], [d('a'), d('b')]).courses.length, 3);
});

test('sans trace, aucun profil n’est dessiné', () => {
  assert.equal(saison.silhouette(null), null);
  assert.equal(saison.silhouette({ altitude_m: null, secteurs: null }), null);
  assert.equal(saison.silhouette({ altitude_m: [10, 20, 15, 40], secteurs: null }).length, 4);
});

test('les onglets : quatre pour le coaché comme pour le gratuit ; l’acheteur garde les cinq', () => {
  assert.deepEqual(onglets.ordreDesOnglets(false, true), ['accueil', 'courses', 'profil', 'bibliotheque']);
  assert.deepEqual(onglets.ordreDesOnglets(false), ['accueil', 'plan', 'courses', 'profil', 'bibliotheque']);
});

// ─── Les actions du calendrier ───────────────────────────────────────────
function monter({ mode, cas = 'normal', plans = [], fiche = null, sansTable = false }) {
  process.env.APP_GRATUITE = mode;
  const journal = [];
  const from = (table) => {
    const q = {
      op: 'select', valeurs: null,
      select() { return q; }, eq() { return q; },
      insert(v) { q.op = 'insert'; q.valeurs = v; return q; }, update(v) { q.op = 'update'; q.valeurs = v; return q; },
      delete() { q.op = 'delete'; return q; },
      upsert: async () => ({ error: null }),
      maybeSingle: async () => ({ data: null, error: null }),
      then(res, rej) {
        journal.push({ table, op: q.op, valeurs: q.valeurs });
        const r = sansTable && table === 'courses_saison' ? { data: null, count: null, error: { message: 'relation inconnue' } } : { data: [], count: 0, error: null };
        return Promise.resolve(r).then(res, rej);
      },
    };
    return q;
  };
  const client = { from, auth: { getClaims: async () => ({ data: cas === 'visiteur' ? null : { claims: { sub: 'u1', email: 'u@exemple.test' } } }) } };
  globalThis.__monde = {
    appels: [], cookies: {}, supabase: true, demonstration: false,
    client: () => client, service: () => client,
    plansDuCompte: async () => plans, ficheDuCompte: async () => fiche, coachConnecte: async () => false,
  };
  return journal;
}
let n = 0;
const actions = async () => import(`${RACINE}lib/app/actionsSaison.ts?cas=${++n}`);
const COURSE = { nom: 'Trail fictif', date: '2099-01-01' };
const loin = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
const UUID = '11111111-1111-4111-8111-111111111111';

test('un coaché ajoute dans SON calendrier, même app gratuite coupée ; rien d’autre n’est écrit', async () => {
  const journal = monter({ mode: 'coupe', plans: [{ id: 'p', coache: true, course_date: '2027-01-01' }] });
  const r = await (await actions()).ajouterCourse({ ...COURSE, date: loin });
  assert.equal(r.ok, true, r.message);
  const ecrit = journal.filter((j) => j.op !== 'select');
  assert.deepEqual(ecrit.map((j) => j.table), ['courses_saison']);
  assert.equal(ecrit[0].valeurs.compte_id, 'u1');
});

test('l’acheteur d’un plan et le visiteur n’écrivent rien', async () => {
  for (const monde of [{ mode: 'coupe', plans: [{ id: 'p', coache: false, course_date: '2027-01-01' }] }, { mode: 'ouvert', cas: 'visiteur' }]) {
    const journal = monter(monde);
    const a = await actions();
    assert.equal((await a.ajouterCourse({ ...COURSE, date: loin })).ok, false);
    assert.equal((await a.modifierCourse(`s:${UUID}`, { etat: 'dossard' })).ok, false);
    assert.equal((await a.retirerCourse(`s:${UUID}`)).ok, false);
    assert.equal(journal.filter((j) => j.op !== 'select').length, 0);
  }
});

test('sans la table : la lecture masque l’ajout et l’écriture refuse, sans rien jeter', async () => {
  const erreurs = console.error;
  console.error = () => {};
  try {
    const journal = monter({ mode: 'coupe', fiche: { id: 'f' }, sansTable: true });
    const r = await (await actions()).ajouterCourse({ ...COURSE, date: loin });
    assert.equal(r.ok, false);
    assert.equal(journal.filter((j) => j.op === 'insert').length, 0);
    assert.match(lire('lib/app/saisonDonnees.ts'), /return \{ disponible: false, lignes: \[\] \};/);
    assert.match(lire('components/app/saison/CalendrierSaison.tsx'), /\{disponible && \(/);
  } finally {
    console.error = erreurs;
  }
});

// ─── La base, les photos, les textes ─────────────────────────────────────
test('la migration : chacun ses lignes, effacées avec le compte, lien http/https', () => {
  const sql = lire('supabase/migrations/20261201100000_courses_saison.sql');
  assert.match(sql, /compte_id uuid not null references public\.comptes \(id\) on delete cascade/);
  assert.match(sql, /enable row level security/);
  for (const geste of ['select', 'insert', 'update', 'delete']) assert.match(sql, new RegExp(`for ${geste} to authenticated`));
  assert.match(sql, /lien ~\* '\^https\?:\/\/'/);
});

test('les photos de l’app sont là, sans métadonnées', () => {
  for (const f of ['coachs.jpg', 'gourde.jpg', 'detail-nolio.jpg', 'logo.png', 'sommet.jpg', 'vallee.jpg', 'chaussures.jpg']) {
    const chemin = `${RACINE}public/app/${f}`;
    assert.ok(existsSync(chemin), f);
    const octets = readFileSync(chemin);
    for (const marque of ['Exif', 'xmpmeta', 'Photoshop', 'eXIf', 'tEXt']) assert.ok(!octets.includes(marque), `${f} : ${marque}`);
  }
});

test('lot 1 : aucune alerte ni agenda annoncés, « CTS » et non « City to Summit », pas d’échange avec le coach proposé à l’acheteur', () => {
  for (const f of ['components/app/AccueilGratuit.tsx', 'components/app/AccueilCoache.tsx', 'components/app/saison/CalendrierSaison.tsx',
    'app/app/courses/page.tsx', 'components/app/habillage/Pieces.tsx', 'components/app/EnTeteMarque.tsx']) {
    const affiche = lire(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join('\n');
    assert.doesNotMatch(affiche, /alerte|rappel par|mon agenda|écris au coach|contacte ton coach/i, f);
    // Le surtitre de l'accueil du visiteur est « CTS · De la ville aux sommets » (coach, 21/12/2026, à la place de « City to Summit »).
    assert.equal(affiche.split(/city to summit/i).length - 1, 0, f);
  }
  assert.match(lire('components/app/AccueilGratuit.tsx'), /<span className=\{s\.eyebrow\}>CTS · De la ville aux sommets<\/span>/);
  assert.doesNotMatch(lire('app/app/courses/page.tsx') + lire('components/app/saison/CalendrierSaison.tsx'), /Côte sauvage|Sept Combes/,
    'les courses inventées restent dans la démonstration');
  assert.match(lire('lib/app/demonstrationSaison.ts'), /process\.env\.NODE_ENV !== 'production'/);
});

test('l’accueil du coaché garde ce qui demande une action ; celui de l’acheteur reste l’ancien', () => {
  const coache = lire('components/app/AccueilCoache.tsx');
  for (const garde of ['<PourBienDemarrer', 'Donne ton accord à ton coach', '<ApresTaCourse', '<CarteProchainObjectif', '<CarteUneSeuleChose', 'Semaine de course', '/app/objectif/nouveau']) {
    assert.ok(coache.includes(garde), garde);
  }
  for (const masque of ['<CarteObjectif', '<CetteSemaine', '<CarteNouveauBadge', '<Piliers']) assert.ok(!coache.includes(masque), masque);
  assert.match(lire('app/app/page.tsx'), /if \(ctx\.coache\) return <AccueilCoache/);
});

test('le temps visé d’une course : les trois aides sont celles du questionnaire du plan (mêmes calculs, mêmes mots)', () => {
  // Depuis le 21/12/2026, le champ et ses aides sont un composant (ChampTemps) : « Nouvelle course » et le module « Effort » le partagent.
  const f = lire('components/app/courses/ChampTemps.tsx');
  for (const m of [/Q\.quatreChronos/, /Q\.chronoDepuisReference/, /Q\.NIVEAUX_CHRONO/, /Une course récente proche/, /Choisir ton allure/, /Regarder du côté de l’ITRA/]) assert.match(f, m);
  assert.doesNotMatch(f, /Je ne sais pas quel temps viser/);
  assert.match(lire('components/app/courses/FormulaireCourse.tsx'), /<ChampTemps temps=\{saisie\.temps\}/);
  assert.match(lire('components/app/courses/CompleterFiche.tsx'), /<ChampTemps temps=\{temps\}/);
});

test('« à venir » passe seul à « ouvertes » à l’heure d’ouverture (Paris) ; les autres états ne bougent pas', () => {
  const t = (iso) => Date.parse(iso);
  // 24/12/2026 12:00 à Paris = 11:00 UTC (heure d'hiver).
  assert.equal(saison.etatAffiche('avenir', '2026-12-24T12:00', t('2026-12-24T10:59:00Z')), 'avenir');
  assert.equal(saison.etatAffiche('avenir', '2026-12-24T12:00', t('2026-12-24T11:00:00Z')), 'ouvertes');
  assert.equal(saison.etatAffiche('avenir', '2026-12-24T12:00', t('2027-01-10T00:00:00Z')), 'ouvertes');
  assert.equal(saison.etatAffiche('avenir', null, t('2027-01-10T00:00:00Z')), 'avenir');
  for (const e of ['attente', 'dossard', 'paspris', 'ouvertes']) assert.equal(saison.etatAffiche(e, '2026-01-01T10:00', t('2027-01-10T00:00:00Z')), e);
  assert.equal(saison.etatAffiche(null, '2026-01-01T10:00'), null);
  // L'été : 12:00 à Paris = 10:00 UTC.
  assert.equal(saison.etatAffiche('avenir', '2027-07-01T12:00', t('2027-07-01T09:59:00Z')), 'avenir');
  assert.equal(saison.etatAffiche('avenir', '2027-07-01T12:00', t('2027-07-01T10:00:00Z')), 'ouvertes');
});
