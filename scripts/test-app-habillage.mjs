#!/usr/bin/env node
/**
 * L'APP, habillage de toutes les pages (retours du coach du 01/12/2026) : courbes de niveau continues, accueils sans
 * nombre de fiches ni « fil de l'app », aucune mention d'un plan quand il n'est pas en vente, les zones du profil
 * identiques à celles du moteur, la page d'une course et son résumé, les calculateurs ouverts à l'app gratuite, la
 * démonstration hors du paquet servi. Données fictives ; sans réseau ni base.
 *
 *   node --test scripts/test-app-habillage.mjs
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
const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');
const affiche = (f) => lire(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join('\n');

test('les courbes de niveau repartent à la hauteur et avec la pente où elles arrivent, et la tuile se répète en hauteur', () => {
  const regle = lire('components/app/habillage/habillage.module.css').match(/\.contours \{ background-image: url\("([^"]+)"\)/)[1];
  const courbes = [...decodeURIComponent(regle).matchAll(/<path d='M0 (-?\d+)C(-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+)S(-?\d+) (-?\d+) (-?\d+) (-?\d+)'/g)]
    .map((m) => m.slice(1).map(Number));
  assert.equal(courbes.length, 9);
  for (const [y, x1, y1, , , , , x2, y2, fin, yFin] of courbes) {
    assert.deepEqual([fin, yFin], [400, y], 'même hauteur aux deux bords');
    assert.equal((y1 - y) / x1, (yFin - y2) / (fin - x2), 'même pente aux deux bords');
  }
  // Une tuile fait 300 de haut : la courbe à y et celle à y + 300 ont la même forme.
  const formes = new Map(courbes.map(([y, , y1]) => [y, y1 - y]));
  for (const [y, forme] of formes) if (formes.has(y + 300)) assert.equal(formes.get(y + 300), forme);
});

test('accueils : « Voir ma saison », zones et style de coureur, aucun nombre de fiches, plus de « fil de l’app »', () => {
  const gratuit = affiche('components/app/AccueilGratuit.tsx');
  assert.match(gratuit, /ou="Voir ma saison"/);
  assert.match(gratuit, /Tes tests de terrain définissent tes zones et ton style de coureur\./);
  assert.doesNotMatch(gratuit, /Avec un compte gratuit/);
  for (const f of ['components/app/AccueilGratuit.tsx', 'components/app/AccueilCompte.tsx', 'components/app/ToutesLesFiches.tsx',
    'app/app/bibliotheque/page.tsx', 'components/app/habillage/PlaceFixe.tsx']) {
    assert.doesNotMatch(affiche(f), /\d+ fiches|\{n\} fiches|fiches\.length\}|\bFilo\b|Le fil de l/, f);
  }
});

test('« Aller plus loin » : hors vente, l’encart ne mène qu’au coaching et ne parle d’aucun plan', () => {
  const src = lire('components/app/AllerPlusLoin.tsx');
  const sans = src.slice(src.indexOf('const vue ='), src.indexOf('const contenu ='));
  assert.doesNotMatch(sans.slice(sans.indexOf(': {')), /\bplan\b(?!Ouvert)/i);
  assert.match(src, /planOuvert\s*\?\s*<Link href="\/app\/aller-plus-loin"[\s\S]*:\s*<Link href="\/app\/le-coaching"/);
  assert.doesNotMatch(affiche('components/app/courses/DossierCourse.tsx'), /pas un plan/);
  assert.match(lire('components/app/FormulaireMeConnecter.tsx'), /\{planOuvert && <p[^\n]*Si tu achètes un plan/);
});

test('les zones du profil sont celles du moteur, et ses calculs ceux de lib/app/zones', async () => {
  const { ZONES_DU_PROFIL, NOMS_DES_ZONES } = await import(`${RACINE}lib/app/zonesDuProfil.ts`);
  const zones = await import(`${RACINE}lib/app/zones.ts`);
  const moteur = JSON.parse(lire('lib/app/exemples/app.json')).plans.L4.plan.zones;
  assert.deepEqual(ZONES_DU_PROFIL.tableau, moteur.tableau);
  assert.deepEqual(ZONES_DU_PROFIL.recoupement, moteur.recoupement);
  assert.equal(NOMS_DES_ZONES.length, moteur.tableau.lignes.length);
  const p = { ...zones.PROFIL_VIDE, fc_seuil1: 152, vc_ms: 4 };
  assert.equal(zones.texteFc(ZONES_DU_PROFIL.tableau.lignes[2].fc, p), 'FC de 147 à 157');
  assert.equal(zones.texteAllureLigne(ZONES_DU_PROFIL.tableau.lignes[4], p), '4:32 à 4:10/km');
});

test('la fiche d’une course passe à la page de la course ; le résumé ne vient que d’un dossier qui le porte', async () => {
  const saison = await import(`${RACINE}lib/app/saison.ts`);
  const ligne = { id: 'l1', nom: 'Trail fictif', course_date: '2027-01-01', distance_km: 20, dplus_m: 500, principale: true, inscription: null,
    ouverture_le: null, lien: null, temps_s: null, rang: null, partants: null, dossier_id: 'a' };
  const dossier = { id: 'a', nom: 'Trail fictif', date: '2027-01-01', distance_km: 20, dplus_m: 500 };
  const resume = { classe: 'vallonne', densite: 25, temps: '2h15', trace: true, duree: '2h15', plat: 'Tempo', cote: null, descente: null, nutrition: null };
  assert.equal('resume' in saison.fusionner([ligne], [dossier]).courses[0], false);
  assert.deepEqual(saison.fusionner([ligne], [{ ...dossier, resume }]).courses[0].resume, resume);
  const page = lire('components/app/saison/CalendrierSaison.tsx');
  for (const texte of ['Ouvrir sa fiche', 'Retirer de mon calendrier', 'Sa place dans ta saison', 'Ton inscription', '<Resultat']) assert.ok(page.includes(texte), texte);
});

test('les calculateurs s’ouvrent sans plan pour l’app gratuite ; la bibliothèque ne les montre plus (décision du coach, 01/12)', () => {
  const page = lire('app/app/calculateurs/[slug]/page.tsx');
  assert.match(page, /const ctx = gratuit \? null : await contexte/);
  const biblio = lire('app/app/bibliotheque/page.tsx');
  for (const href of ['/app/calculateurs/calculateur', '/app/calculateurs/calculateur-nutrition']) assert.ok(!biblio.includes(`href="${href}"`), href);
});

test('la démonstration : données inventées, chargées en développement seulement', () => {
  assert.match(lire('lib/app/demonstrationFiche.ts'), /process\.env\.NODE_ENV !== 'production'/);
  for (const f of ['app/app/courses/[id]/page.tsx', 'app/app/courses/[id]/nutrition/page.tsx']) {
    assert.doesNotMatch(lire(f), /demonstrationFicheDonnees|course-demo/, f);
    assert.match(lire(f), /!supabaseConfigure\(\) && demonstrationOuverte\(\)/, f);
  }
  const demo = JSON.parse(lire('lib/app/exemples/course-demo.json'));
  assert.equal(demo.course.nom, 'Trail des Deux Vallées');
  assert.equal(demo.zones.lignes.length, 5);
});
