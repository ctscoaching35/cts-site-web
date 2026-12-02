#!/usr/bin/env node
/**
 * L'APP, lot 2 (maquette v5 validée par le coach) : les accueils du visiteur et du compte gratuit (rien de promis qui
 * n'existe pas, le plan seulement quand les plans sont en vente), la barre du bas, le format dit sans « (undefined) », et
 * les courses du calendrier proposées à la demande de coaching, contrôle du serveur compris. Courses fictives ; sans
 * réseau ni base.
 *
 *   node --test scripts/test-app-lot2.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-app-gratuite.mjs`).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    let r;
    try {
      r = nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) r = nextResolve(`${specifier}.ts`, context);
      else throw e;
    }
    return r.url.endsWith('/lib/app/supabase.ts') ? { url: MONDE, shortCircuit: true } : r;
  },
});
const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');
// Ce qui peut se lire à l'écran : les lignes de commentaire retirées.
const affiche = (f) => lire(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join('\n');
const plan = await import(`${RACINE}lib/plan.ts`);
const courses = await import(`${RACINE}lib/app/coursesPourCoaching.ts`);
const regles = await import(`${RACINE}lib/app/coachingRegles.ts`);
const outils = await import(`${RACINE}lib/app/outilsDuCompte.ts`);
const vitrine = await import(`${RACINE}lib/app/vitrine.ts`);
const bibliotheque = await import(`${RACINE}lib/app/bibliotheque.ts`);

// ─── Le format sous la distance ──────────────────────────────────────────
test('le format se dit sans « (undefined) » : le moteur ne donne que le code et le nom', () => {
  const config = { formats: [{ code: 'TM', nom: 'Trail Marathon' }, { code: 'TC', nom: 'Trail Court' }] };
  assert.equal(plan.noteFormat({ format: 'TM', niveau: '', distance_km: '42' }, config), 'Ta course est un Trail Marathon.');
  const ferme = plan.noteFormat({ format: 'TM', niveau: 'debutant', distance_km: '42' }, { ...config, formats_par_niveau: { debutant: ['TC'] } });
  assert.match(ferme, /est un Trail Marathon : .*Choisis une course de Trail Court/);
  assert.doesNotMatch(ferme, /undefined|\(\)/);
  const avec = { formats: [{ code: 'TM', nom: 'Trail Marathon', bornes: '30 à 50 km' }] };
  assert.equal(plan.noteFormat({ format: 'TM', niveau: '', distance_km: '42' }, avec), 'Ta course est un Trail Marathon (30 à 50 km).');
});

// ─── Les courses de la demande de coaching ───────────────────────────────
const JOUR = '2026-12-01';
const dossier = { id: 'd1', nom: 'Trail des Crêtes', course_date: '2027-03-01', distance_km: '20.00', dplus_m: 500 };
const ligne = (id, nom, date, suite = {}) => ({ id, nom, course_date: date, distance_km: null, dplus_m: null, inscription: null, dossier_id: null, ...suite });

test('les courses à venir du calendrier s’ajoutent aux dossiers, sans doublon', () => {
  const r = courses.reunirLesCourses([dossier], [
    ligne('s1', ' trail des cretes ', '2027-03-01'),
    ligne('s2', 'Autre nom du même dossier', '2027-03-01', { dossier_id: 'd1' }),
    ligne('s3', 'Trail des Crêtes', '2027-04-01'),
    ligne('s4', 'La Boucle', '2027-01-15'),
    ligne('s5', 'La Boucle', '2027-01-15'),
    ligne('s6', 'Passée', '2026-11-30'),
    ligne('s7', 'Pas prise', '2027-05-01', { inscription: 'paspris' }),
  ], JOUR);
  assert.deepEqual(r.map((c) => c.id), ['s4', 'd1', 's3']);
  assert.equal(r[1].distance_km, 20);
  // Sans calendrier : les dossiers, comme avant, même passés ou sans date.
  const seuls = courses.reunirLesCourses([{ ...dossier, id: 'a', course_date: '2026-01-01' }, { ...dossier, id: 'b', course_date: null }], [], JOUR);
  assert.deepEqual(seuls.map((c) => c.id), ['a', 'b']);
});

function base({ sansTable = false } = {}) {
  const tables = { courses_gratuites: [dossier], courses_saison: [ligne('s1', 'La Boucle des Marais', '2099-01-15', { distance_km: 12, dplus_m: 110 })] };
  const lus = [];
  globalThis.__monde = {
    appels: [],
    client: () => ({
      from: (table) => ({
        select: () => ({
          eq(colonne, valeur) {
            lus.push([table, colonne, valeur]);
            const r = sansTable && table === 'courses_saison' ? { data: null, error: { message: 'relation absente' } }
              : { data: tables[table], error: null };
            return Object.assign(Promise.resolve(r), { order: () => Promise.resolve(r) });
          },
        }),
      }),
    }),
  };
  return lus;
}

test('les deux listes se lisent pour SON compte ; une course du calendrier passe le contrôle du serveur', async () => {
  const lus = base();
  const liste = await courses.coursesPourCoaching('u1');
  assert.deepEqual(lus.map((l) => l.slice(1)), [['compte_id', 'u1'], ['compte_id', 'u1']]);
  assert.deepEqual(liste.map((c) => c.id), ['d1', 's1']);
  const envoi = {
    nom: 'Clara Test', naissance: '1988', ville: 'Rennes', course_depuis: '3_5', experience_trail: 'intermediaire', seances: '4', volume_hebdo_actuel: '5h',
    sortie_longue_actuelle: '2h', terrain: ['tapis'], critere_intensite: 'parfois', critere_denivele: 'jamais', jours: ['mar'], temps_seance: '45_60', montre: 'gps_fc', nolio: 'sais_pas',
    telephone: '06 12 34 56 78', moments: ['lun_soir'], objectif: { kind: 'app', course_id: 's1', nom: 'Faux nom' },
  };
  const options = { experienceConnue: null, anneeCourante: 2026, coursesDuCompte: liste };
  const r = regles.lireDemande(envoi, options);
  assert.ok(r.ok, r.message);
  assert.deepEqual(r.demande.reponses.objectif,
    { kind: 'app', course_id: 's1', nom: 'La Boucle des Marais', date: '2099-01-15', distance_km: 12, dplus_m: 110 });
  assert.equal(regles.lireDemande({ ...envoi, objectif: { kind: 'app', course_id: 'celle-d-un-autre' } }, options).ok, false);
  assert.match(lire('lib/app/actionsDemandesCoaching.ts'), /coursesDuCompte: courses,/);
  assert.match(lire('lib/app/actionsDemandesCoaching.ts'), /await coursesPourCoaching\(acces\.compteId\)/);
  assert.match(lire('app/app/coaching/page.tsx'), /await coursesPourCoaching\(acces\.compteId\)/);
});

test('sans la table du calendrier : les dossiers seuls, comme avant, et une course d’un autre est refusée', async () => {
  const erreurs = console.error;
  console.error = () => {};
  try {
    base({ sansTable: true });
    assert.deepEqual((await courses.coursesPourCoaching('u1')).map((c) => c.id), ['d1']);
  } finally {
    console.error = erreurs;
  }
});

// ─── Les accueils ────────────────────────────────────────────────────────
test('le plan ne paraît sur les accueils que si les plans sont en vente', () => {
  const place = affiche('components/app/habillage/PlaceFixe.tsx');
  const avant = place.slice(0, place.indexOf('{planOuvert && ('));
  assert.ok(avant.length > 0);
  assert.doesNotMatch(avant, /Le plan|Choisir un plan|\/app\/aller-plus-loin/);
  for (const f of ['components/app/AccueilGratuit.tsx', 'components/app/AccueilCompte.tsx']) {
    assert.doesNotMatch(affiche(f), /\b[Pp]lan\b(?!Ouvert)|aller-plus-loin['"]/, f);
    assert.match(lire(f), /<PlaceFixe planOuvert=\{planOuvert\}/, f);
  }
  assert.match(lire('app/app/page.tsx'), /await planOuvert\(\)/);
});

// Habillage (01/12) : « Fiche prête / à compléter », « À faire » et les calculateurs sont codés ; l'agenda et les rappels, non.
test('rien de promis qui n’existe pas : ni agenda, ni rappel, ni note de maquette', () => {
  for (const f of ['components/app/AccueilGratuit.tsx', 'components/app/AccueilCompte.tsx', 'components/app/habillage/PlaceFixe.tsx', 'lib/app/outilsDuCompte.ts']) {
    assert.doesNotMatch(affiche(f), /agenda\.|ton agenda|rappel|e-mail à l’ouverture|Note de maquette|écris-nous/i, f);
  }
});

test('les bios, mot pour mot, et la photo des coachs en entier', () => {
  const place = lire('components/app/habillage/PlaceFixe.tsx');
  for (const phrase of ['kinés du sport depuis plus de 10 ans et coachs trail', 'Tous les deux kinés sur l’UTMB Mont-Blanc.', 'Kiné du sport à Rennes',
    'Trails courts, maratrails, trails longs', 'UTMB Index 737', 'Court sur les sentiers bretons', 'Kiné du sport à Annecy', 'Trails longs et ultra',
    'Finisher de l’UTMB', 'Court au pied des Aravis, près d’Annecy']) assert.ok(place.includes(phrase), phrase);
  assert.match(lire('components/app/habillage/habillage.module.css'), /\.offresPhoto img \{ display: block; width: 100%; height: auto;/);
});

test('les fiches en avant sont les vraies ; les outils ne disent que ce que les données savent', () => {
  const familles = bibliotheque.lireBibliotheque();
  for (const slugs of [vitrine.VITRINE_VISITEUR, vitrine.A_LIRE]) {
    assert.deepEqual(vitrine.fichesEnAvant(familles, slugs).map((f) => f.slug), slugs);
  }
  assert.equal(outils.etatProfil({}), 'À remplir : ton premier test, 3 et 12 minutes');
  assert.equal(outils.etatProfil({ parole: { fc_seuil1: 150, v_seuil1_ms: null, le: JOUR } }), 'Seuil 1 mesuré · il reste ta vitesse critique');
  assert.match(outils.etatProfil({ vc: { efforts: [], vc_ms: 3.8, d_prime_m: 200, le: JOUR } }), /^Plutôt (rapide|endurant) · vitesse critique mesurée$/);
  assert.equal(outils.etatDossiers(0), 'Importe sa trace GPX : pentes, effort, nutrition.');
  assert.equal(outils.etatDossiers(2), '2 dossiers de course créés');
  assert.equal(outils.etatCalendrier([], JOUR), 'Aucune course à venir');
});

test('la barre du bas : sa place est gardée en bas des pages, sous la fiche ouverte et pour les champs', () => {
  assert.match(lire('app/globals.css'), /--barre-app: calc\(86px \+ env\(safe-area-inset-bottom, 0px\)\)/);
  assert.match(lire('app/globals.css'), /html:has\(nav\[data-barre-app\]\) \{\s*scroll-padding-bottom/);
  assert.match(lire('app/app/layout.tsx'), /pb-\[calc\(var\(--barre-app\)\+10px\)\]/);
  assert.match(lire('components/app/CadreSite.tsx'), /bottom-\[var\(--barre-app\)\]/);
  const barre = lire('components/app/BarreOnglets.tsx');
  assert.match(barre, /data-barre-app/);
  assert.match(barre, /bg-menthe text-indigo/);
});
