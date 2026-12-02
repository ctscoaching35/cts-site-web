#!/usr/bin/env node
/**
 * LE DOSSIER UNIQUE, ÉTAPE 6 (décision du coach du 02/12/2026) : accepter une demande de coaching préremplit le profil du dossier (tracé
 * « demande ») avec ce que la personne a répondu ; le tapis n'est repris que pour les demandes envoyées depuis la reformulation « Tapis de
 * course avec pente » ; le formulaire d'objectif s'ouvre rempli de sa course (rien n'est créé tout seul). Des cas fictifs, sans réseau.
 *
 *   node --test scripts/test-demande-preremplie.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const { profilDepuisLaDemande, courseDeLaDemande } = await import(`${RACINE}lib/app/demandePreremplie.ts`);
const regles = await import(`${RACINE}lib/app/coachingRegles.ts`);
const lire = (chemin) => readFileSync(`${RACINE}${chemin}`, 'utf8');

const DEMANDE = { jours: ['mar', 'jeu', 'sam', 'dim'], jour_sl: 'dim', seances: '3', cote_min: '12', terrain: ['chemins', 'tapis'] };
const APRES = '2026-12-03';
const AVANT = '2026-12-01';

test('une demande complète : les cinq champs, aux formats du formulaire du profil', () => {
  assert.deepEqual(profilDepuisLaDemande(DEMANDE, APRES), {
    jours_disponibles: ['mardi', 'jeudi', 'samedi', 'dimanche'], jour_sl: 'dimanche', freq_hebdo: '3', cote_min: '12', terrain: 'tres_pentu', tapis: 'oui',
  });
});

test('le jour même de la reformulation compte ; une demande sans tapis coché vaut « non »', () => {
  assert.equal(profilDepuisLaDemande(DEMANDE, '2026-12-02T08:00:00Z').tapis, 'oui');
  assert.equal(profilDepuisLaDemande({ ...DEMANDE, terrain: ['chemins'] }, APRES).tapis, 'non');
});

test('une demande d’avant le 02/12/2026 : le tapis n’est pas repris, le reste oui', () => {
  const p = profilDepuisLaDemande(DEMANDE, AVANT);
  assert.ok(!('tapis' in p));
  assert.equal(p.cote_min, '12');
  assert.equal(regles.enClair.terrain('tapis', AVANT), 'Tapis de course');
  assert.equal(regles.enClair.terrain('tapis', APRES), 'Tapis de course avec pente');
  assert.equal(regles.enClair.terrain('tapis'), 'Tapis de course avec pente');
});

test('« peu importe » : pas de jour de sortie longue ; un jour hors de ses jours n’est pas repris', () => {
  assert.ok(!('jour_sl' in profilDepuisLaDemande({ ...DEMANDE, jour_sl: 'peu_importe' }, APRES)));
  assert.ok(!('jour_sl' in profilDepuisLaDemande({ ...DEMANDE, jour_sl: 'lun' }, APRES)));
});

test('« 5 ou plus » vaut 5 ; un nombre de séances qui ne tient pas dans ses jours n’est pas repris', () => {
  assert.equal(profilDepuisLaDemande({ ...DEMANDE, jours: ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam'], jour_sl: 'sam', seances: '5_plus' }, APRES).freq_hebdo, '5');
  assert.ok(!('freq_hebdo' in profilDepuisLaDemande({ ...DEMANDE, seances: '5_plus' }, APRES)));
});

test('la côte : lue comme au formulaire (minutes), vide ou illisible : pas reprise', () => {
  assert.equal(profilDepuisLaDemande({ ...DEMANDE, cote_min: '1,5' }, APRES).cote_min, '1.5');
  for (const brut of ['', 'beaucoup']) {
    const p = profilDepuisLaDemande({ ...DEMANDE, cote_min: brut }, APRES);
    assert.ok(!('cote_min' in p) && !('terrain' in p));
  }
});

test('un profil existant garde toutes ses autres clés', () => {
  const ancien = { niveau: 'intermediaire', critere_intensite: 'parfois', cout_trail: 'descente', jours_disponibles: ['lundi'] };
  const p = profilDepuisLaDemande(DEMANDE, APRES, ancien);
  for (const k of ['niveau', 'critere_intensite', 'cout_trail']) assert.equal(p[k], ancien[k]);
  assert.deepEqual(p.jours_disponibles, ['mardi', 'jeudi', 'samedi', 'dimanche']);
  assert.deepEqual(ancien.jours_disponibles, ['lundi'], 'l’ancien n’est pas modifié');
});

test('ne reprend ni la santé, ni le téléphone, ni la montre, ni Nolio, ni le niveau ; ce qu’il attend, la naissance et la ville vont dans « Avant l’appel » seulement', () => {
  const p = profilDepuisLaDemande({ ...DEMANDE, montre: 'gps_fc', nolio: 'oui', attentes: 'x', mot: 'y', naissance: 1990, ville: 'Rennes', temps_seance: '45_60' }, APRES);
  assert.deepEqual(Object.keys(p).sort(), ['avant_appel', 'cote_min', 'freq_hebdo', 'jour_sl', 'jours_disponibles', 'tapis', 'terrain']);
  assert.deepEqual(p.avant_appel, { attentes: 'x', naissance: '1990', ville: 'Rennes' }, 'ni le mot, ni la montre, ni Nolio');
});

test('une demande qui n’apporte rien : pas de profil', () => {
  assert.equal(profilDepuisLaDemande({}, APRES), null);
});

test('la course : nom, date, distance, D+ ; « aucune » : rien', () => {
  assert.deepEqual(courseDeLaDemande({ kind: 'libre', nom: 'Trail des Crêtes', date: '2027-05-15', distance_km: 28, dplus_m: 1400 }),
    { course_nom: 'Trail des Crêtes', date_course: '2027-05-15', distance_km: '28', dplus_m: '1400' });
  assert.deepEqual(courseDeLaDemande({ kind: 'app', course_id: 'c1', nom: 'Course X', date: null, distance_km: null, dplus_m: null }), { course_nom: 'Course X' });
  assert.equal(courseDeLaDemande({ kind: 'aucune' }), null);
  assert.equal(courseDeLaDemande(undefined), null);
});

test('l’acceptation : le profil part avec les repères, « par sa demande » ; un échec fait repartir la fiche (comportement d’avant)', () => {
  const s = lire('lib/app/actionsDemandesCoaching.ts');
  assert.match(s, /profilDepuisLaDemande\(d\.reponses, d\.envoyee_le, \(await lireDossier\(service, athleteId\)\)\?\.fiche\.profil\)/);
  assert.match(s, /\.\.\.\(profil \? \{ profil \} : \{\}\) \}, 'demande', coach\.compteId\)/);
  assert.match(s, /if \(erreurDossier\) \{[^}]*delete\(\)\.eq\('id', athleteId\)/s);
});

test('la page du coach : le formulaire d’objectif s’ouvre rempli, sans rien créer', () => {
  const s = lire('app/app/coach/nouveau/page.tsx');
  assert.match(s, /courseDeLaDemande\(demandeAcceptee\?\.reponses\.objectif\)/);
  assert.match(s, /deLaDemande \? \{ \.\.\.suite\?\.initial, \.\.\.semaineDeLObjectifEnCours, \.\.\.deLaDemande \}/);
  assert.ok(!/insert\(/.test(s));
});
