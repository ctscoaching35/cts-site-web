// Les séances types de chaque zone, dessinées (maquette validée par le coach le 21/12/2026, piste A) : une ligne par séance (dessin
// en barres, notation compacte, récupération en gris), une astuce courte par zone, et UN SEUL composant pour toutes les versions de
// l'app (gratuite, plan, coaching).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const RACINE = new URL('..', import.meta.url);
const lire = (f) => readFileSync(new URL(f, RACINE), 'utf8');
const { seancesDeLaZone, LEGENDE_RECUP } = await import(new URL('lib/app/seancesParZone.ts', RACINE).href);
const { NOMS_DES_ZONES } = await import(new URL('lib/app/zonesDuProfil.ts', RACINE).href);

const ZONES = NOMS_DES_ZONES.map((z, i) => ({ ...z, ...seancesDeLaZone(i) }));
const zone = (nom) => ZONES.find((z) => z.nom.startsWith(nom));
const lignes = (nom) => zone(nom).seances.map((e) => `${e.terrain} : ${e.dose} | ${e.recup}`);
const efforts = (e) => e.barres.filter((b) => b.genre === 'effort').map((b) => b.duree);
const recups = (e) => e.barres.filter((b) => b.genre === 'recup').map((b) => b.duree);

test('chaque zone du tableau a ses séances : une ligne par séance, jamais une phrase longue', () => {
  assert.equal(ZONES.length, 7);
  assert.equal(seancesDeLaZone(7), null, 'hors du tableau : rien');
  for (const z of ZONES) {
    assert.ok(z.seances.length >= 2 && z.seances.length <= 3, `${z.nom} : 2 ou 3 séances`);
    assert.equal(new Set(z.seances.map((e) => e.terrain)).size, z.seances.length, `${z.nom} : un terrain par ligne`);
    for (const e of z.seances) {
      assert.ok(e.dose.length <= 22, `${z.nom}, ${e.terrain} : la notation est compacte (« ${e.dose} »)`);
      assert.ok(e.recup.length <= 36, `${z.nom}, ${e.terrain} : la récupération tient en quelques mots (« ${e.recup} »)`);
      assert.ok(!/[.;:]/.test(e.dose + e.recup), `${z.nom}, ${e.terrain} : pas de phrase`);
      // Le RPE (hors celui d'une récupération), la FC et l'allure restent dans la ligne de la zone.
      assert.doesNotMatch(`${e.dose} ${e.recup}`, /bpm|au km|\bFC\b|\d:\d\d/, `${z.nom}, ${e.terrain} : ni FC ni allure dans le volet`);
    }
    assert.ok(z.astuce.length <= 80 && z.astuce.endsWith('.'), `${z.nom} : une astuce courte`);
  }
});

test('les doses sont celles des gabarits du coach, en plus court : aucun chiffre nouveau', () => {
  assert.deepEqual(lignes('Récupération'), ['Plat : 30 min | footing très facile', 'Côte : Marche | pas de séance en côte']);
  assert.deepEqual(lignes('Endurance'), ['Plat : 45 min | d’un seul tenant', 'Vallonné : 45 min | au même effort']);
  assert.deepEqual(lignes('Seuil 1'), ['Plat : 20 · 15 · 10 min | récup 3 min · de plus en plus vite', 'Côte : 3 × 10 min | en montée',
    'Côte d’1 min : 12 · 10 · 8 min | en navettes, sans pause']);
  assert.deepEqual(lignes('Tempo'), ['Plat : 5 · 8 · 10 · 8 · 5 min | récup 2 min', 'Côte : 3 × 8 min | en montée',
    'Côte d’1 min : 3 · 5 · 7 · 5 · 3 min | en navettes, sans pause']);
  // Seuil 2 en côte : la source ne dit pas la récupération des 5 × 4 min, rien n'est ajouté.
  assert.deepEqual(lignes('Seuil 2'), ['Plat : 4 · 6 · 8 · 6 · 4 min | récup 2 min', 'Côte : 5 × 4 min | en montée',
    'Côte d’1 min : 2 × (10 × 1 min) | redescente RPE 3']);
  assert.deepEqual(lignes('VO2max'), ['Plat : 4 · 3 · 2 · 1 min | récup 3 min · 2 min 30 · 2 min', 'Côte : 2 × (6 × 1 min) | récup 3 min entre les séries']);
  assert.deepEqual(lignes('Sprint'), ['Plat : 6 à 8 × 20 s | récup 1 min en marchant', 'Côte : 6 à 8 × 10 à 20 s | redescente en marchant']);
});

test('« Traileur citadin » est devenu « Côte d’1 min » ; en VO2max sa ligne est fondue dans « Côte »', () => {
  const source = lire('lib/app/seancesParZone.ts');
  assert.ok(!/traileur citadin/i.test(source));
  assert.deepEqual(ZONES.filter((z) => z.seances.some((e) => e.terrain === 'Côte d’1 min')).map((z) => z.nom), ['Seuil 1', 'Tempo', 'Seuil 2']);
  assert.deepEqual(zone('VO2max').seances.map((e) => e.terrain), ['Plat', 'Côte']);
});

test('l’astuce de chaque zone ; en VO2max, la FC qui arrive tard', () => {
  assert.equal(zone('Endurance').astuce, 'C’est l’effort qui règle l’allure, pas le relief.');
  assert.equal(zone('Seuil 2').astuce, 'La même intensité de la première à la dernière.');
  assert.equal(zone('VO2max').astuce, 'Ta FC n’atteint cette zone qu’en fin de séance.');
  assert.equal(LEGENDE_RECUP, 'récup : en trottinant sur le plat, la redescente en côte.');
});

test('le dessin suit la séance : la largeur dit la durée, la hauteur l’intensité, la récupération en gris', () => {
  const [plat, cote, navettes] = zone('Seuil 1').seances;
  assert.deepEqual([efforts(plat), recups(plat)], [[20, 15, 10], [3, 3]]);
  assert.deepEqual(efforts(cote), [10, 10, 10]);
  assert.equal(cote.barres.filter((b) => b.genre === 'espace').length, 2, 'la redescente : un espace, sans durée inventée');
  // Les navettes : des blocs collés, sans pause (Seuil 1 et Tempo).
  assert.deepEqual(navettes.barres, [12, 10, 8].map((duree) => ({ genre: 'effort', duree })));
  assert.deepEqual(zone('Tempo').seances[2].barres, [3, 5, 7, 5, 3].map((duree) => ({ genre: 'effort', duree })));
  assert.deepEqual([efforts(zone('Seuil 2').seances[0]), recups(zone('Seuil 2').seances[0])], [[4, 6, 8, 6, 4], [2, 2, 2, 2]]);
  assert.equal(efforts(zone('Seuil 2').seances[2]).length, 20, '2 × 10 montées');
  assert.deepEqual([efforts(zone('VO2max').seances[0]), recups(zone('VO2max').seances[0])], [[4, 3, 2, 1], [3, 2.5, 2]]);
  assert.deepEqual([efforts(zone('VO2max').seances[1]).length, recups(zone('VO2max').seances[1])], [12, [3]]);
  assert.deepEqual(zone('Récupération').seances[1].barres, [], 'la marche en côte ne se dessine pas');
  // La hauteur monte avec la zone, et reste au-dessus de celle d'une récupération (20 % dans le CSS) dès l'endurance.
  const hauteurs = ZONES.map((z) => z.hauteur);
  assert.deepEqual(hauteurs, [...hauteurs].sort((a, b) => a - b));
  assert.equal(new Set(hauteurs).size, 7);
  assert.ok(hauteurs[1] > 20 && hauteurs[6] <= 100);
  assert.match(lire('components/app/SeancesTypes.module.css'), /\.dessin \.recup \{ height: 20%;/);
});

test('un seul composant, branché dans toutes les versions de l’app : gratuite, plan, coaching', () => {
  const composant = lire('components/app/SeancesTypes.tsx');
  assert.match(composant, /export default function SeancesTypes\(\{ zone, couleur \}: \{ zone: number; couleur: string \}\)/);
  assert.match(composant, /z\.seances\.map\(\(e\) => \(\s*<div key=\{e\.terrain\} className=\{s\.seance\}>/, 'une ligne par séance');
  assert.match(composant, /<span className=\{s\.dose\}><b>\{e\.dose\}<\/b><em>\{e\.recup\}<\/em><\/span>/);
  assert.match(composant, /<p className=\{s\.astuce\}>\{z\.astuce\}<\/p>/);
  assert.match(composant, /aria-hidden="true"/, 'le dessin est décoratif : la notation dit la même chose');
  // L'app gratuite (et le coaché, qui l'utilise) : « Tes zones » de la trame.
  const gratuit = lire('components/app/habillage/Zones.tsx');
  assert.match(gratuit, /<SeancesTypes zone=\{i\} couleur=\{z\.couleur\} \/>/);
  assert.match(gratuit, /<LegendeSeances \/>/);
  // Le plan et le coaching (app/app/profil/page.tsx), et la page de l'athlète côté coach : le tableau des zones.
  const plan = lire('components/app/ZonesEtStyle.tsx');
  assert.match(plan, /<SeancesTypes zone=\{i\} couleur=\{TEINTES\[i\] \?\? '#2F2D4E'\} \/>/);
  assert.match(plan, /const avecSeances = lignes\.length === 7;/, 'seulement sur les sept zones du tableau');
  assert.match(plan, /\{avecSeances && <LegendeSeances \/>\}/);
  assert.match(lire('app/app/profil/page.tsx'), /<TableauZones zones=\{zones\} lignes=\{lignes\} profil=\{profil\} titre="Tes zones" saisie=\{saisie\} \/>/);
  // Personne d'autre ne réécrit les séances : le contenu vit à un seul endroit.
  for (const f of ['components/app/habillage/Zones.tsx', 'components/app/ZonesEtStyle.tsx']) assert.ok(!lire(f).includes('seancesParZone'), f);
});

test('rien des plans, aucune invitation à échanger avec le coach', () => {
  const textes = ZONES.flatMap((z) => [z.astuce, ...z.seances.flatMap((e) => [e.terrain, e.dose, e.recup])]).join(' ');
  assert.doesNotMatch(textes, /\bplans?\b|€|prix|achat|coach|contacte|écris/i);
});
