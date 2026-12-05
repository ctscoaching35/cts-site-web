#!/usr/bin/env node
/**
 * Les retouches de l'app gratuite demandées par le coach le 05/12/2026, après sa navigation :
 *   1. la carte d'identité : « Trois repères, deux tests », la FC au seuil 2 relevée en séance, la case Seuil 2 vide dit « ensuite » ;
 *   4. l'accueil sur ordinateur : le bandeau indigo et sa montagne vont jusqu'au bord droit ;
 *   2. une page par test, tirée des fiches validées de la bibliothèque, avec la saisie du résultat et le lien vers la fiche.
 * Lecture des sources, sans réseau.
 *
 *   node --test scripts/test-app-retouches-05-12.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const lire = (f) => readFileSync(`${RACINE}${f}`, 'utf8');

test('retouche 1 : la carte d’identité vide annonce trois repères et deux tests, la FC au seuil 2 en séance', () => {
  const profil = lire('components/app/ProfilGratuit.tsx');
  assert.match(profil, /'Trois repères, deux tests'/);
  assert.match(profil, /'Deux tests de terrain, sur le plat, sans laboratoire, puis ta FC au seuil 2 relevée en séance\.'/);
  assert.doesNotMatch(profil, /À remplir en deux tests/);
});

test('retouche 1 : la case Seuil 2 vide dit « ensuite », sans le pointillé ambre des tests à faire', () => {
  const profil = lire('components/app/ProfilGratuit.tsx');
  assert.match(profil, /titre === 'Seuil 2' \? s\.ens : s\.am/);
  assert.match(profil, /titre === 'Seuil 2' \? 'ensuite' : 'à mesurer'/);
  const css = lire('components/app/habillage/habillage.module.css');
  const ens = css.split('\n').filter((l) => l.startsWith('.repere.ens'));
  assert.ok(ens.length > 0, 'la case « ensuite » a son style');
  for (const l of ens) {
    assert.doesNotMatch(l, /ambre|dashed/, 'ni ambre ni pointillé');
    assert.doesNotMatch(l, /#[0-9a-f]{3,6}\b|rgba?\(/i, 'que des jetons');
  }
});

test('retouche 4 : sur grand écran, la montagne de fond de l’accueil va jusqu’au bord droit, sans coin carré', () => {
  const accueil = lire('components/app/AccueilGratuit.tsx');
  assert.doesNotMatch(accueil, /90-8v146z/, 'la montagne ne s’arrête plus net au bord du dessin');
  assert.match(accueil, /fill="#FFFFFF" fillOpacity="\.06"/);
  const fond = accueil.match(/<path d="(M118 190[^"]*)" fill="#FFFFFF" fillOpacity="\.06"/)[1];
  assert.match(fond, /H1200V190z$/, 'elle déborde à droite comme le tracé (H1200), le bandeau la coupe à son bord');
  const css = lire('components/app/habillage/habillage.module.css');
  assert.match(css, /\.cime \{[^}]*overflow: visible/);
  assert.match(css, /\.bandeau \{[^}]*overflow: hidden/);
});
