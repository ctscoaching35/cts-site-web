#!/usr/bin/env node
/**
 * L'APP SUR ORDINATEUR et le profil du coaché (retour du coach du 01/12/2026) : la barre en haut dès 1024 px et sa
 * disparition sur téléphone, les enveloppes de composition transparentes sous 1024 px, les saisies (Entrée, dépôt de la
 * trace, saisie gardée après un envoi), une seule carte pour ce que le coaché a rempli. Sans réseau ni base.
 *
 *   node --test scripts/test-app-ordinateur.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('la barre du haut sur ordinateur, la barre du bas sur téléphone', () => {
  const barre = lire('components/app/BarreOnglets.tsx');
  assert.match(barre, /data-nav-ordi[\s\S]*?className="hidden lg:block fixed top-0/);
  assert.match(barre, /data-barre-app[\s\S]*?className="lg:hidden /);
  assert.match(barre, /Me connecter/);
  assert.match(barre, /Mon compte/);
  assert.match(lire('app/globals.css'), /@media \(min-width: 1024px\) \{\s*html:has\(nav\[data-nav-ordi\]\) \{\s*--barre-app: 0px;/);
});

test('sous 1024 px, les enveloppes de composition ne changent rien', () => {
  const css = lire('components/app/habillage/habillage.module.css');
  assert.match(css, /\.calCols, \.calCote, \.princTete \{ display: contents; \}/);
  assert.match(css, /\.grilleOutils, \.rangeeLire, \.biblioTete, \.famGrille \{ display: contents; \}/);
  assert.match(css, /\.seulOrdi \{ display: none; \}/);
});

test('les saisies : Entrée enregistre, la trace se dépose, un envoi ne vide pas les champs', () => {
  assert.match(lire('components/app/saison/CalendrierSaison.tsx'), /e\.key === 'Enter'\) \{ e\.preventDefault\(\); e\.currentTarget\.blur\(\); \}/);
  assert.match(lire('components/app/courses/FormulaireCourse.tsx'), /onDrop=\{deposer\}/);
  for (const f of ['components/app/FormulaireZones.tsx', 'components/app/ProfilAthlete.tsx']) {
    assert.match(lire(f), /onReset=\{\(e\) => e\.preventDefault\(\)\}/, f);
  }
});

test('le Profil : une seule carte pour ce qui est rempli, son ancre et « Modifier » gardés, les badges repliés', () => {
  const p = lire('app/app/profil/page.tsx');
  assert.equal((p.match(/id="profil-entrainement"/g) ?? []).length, 1);
  assert.equal((p.match(/'Ta carte de coureur'/g) ?? []).length, 1);
  assert.doesNotMatch(p, />Ta carte de coureur<|>Ton profil d’entraînement</);
  assert.match(p, /'Modifier mon profil'/);
  assert.match(p, /<CarteIdentite/);
  assert.match(p, /<TableauZones/);
  assert.match(lire('components/app/Badges.tsx'), /<details[\s\S]*?Voir ›/);
});
