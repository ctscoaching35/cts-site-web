#!/usr/bin/env node
/**
 * Les retouches de l'app gratuite demandées par le coach le 05/12/2026, après sa navigation :
 *   1. la carte d'identité : « Trois repères à mesurer » (deux tests et une mesure en séance), la case Seuil 2 vide dit « ensuite » ;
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

test('retouche 1 : la carte d’identité vide annonce trois repères à mesurer, deux tests et une mesure en séance', () => {
  const profil = lire('components/app/ProfilGratuit.tsx');
  assert.match(profil, /'Trois repères à mesurer'/);
  assert.match(profil, /titre="La mesure de ta FC au seuil 2"/);
  assert.match(profil, /'Deux tests de terrain et une mesure en séance, sur le plat, sans laboratoire\.'/);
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

test('retouche 2 : chaque test a sa page, ses rubriques, la saisie en bas et le lien vers sa fiche', () => {
  const contenu = lire('lib/app/pagesDesTests.ts');
  const route = lire('app/app/profil/test/[test]/page.tsx');
  const profil = lire('components/app/ProfilGratuit.tsx');
  assert.match(route, /pageDuTest\(test\)/);
  assert.match(route, /if \(!page\) notFound\(\)/);
  assert.match(route, /test=\{page\.slug\}/);
  for (const [slug, no, fiche] of [['vitesse-critique', '01', 'vitesse-critique'], ['parole', '02', 'test-parole'], ['fc-seuil-2', '03', 'frequence-cardiaque']]) {
    assert.match(contenu, new RegExp(`slug: '${slug}', no: '${no}', titre: '[^']+', fiche: '${fiche}'`), `la page ${slug}`);
    assert.match(profil, new RegExp(`lienDuTest\\('${slug}'\\)`), `la liste « Les tests » ouvre ${slug}`);
    assert.ok(lire(`public/bibliotheque/${fiche}.html`).length > 0, `la fiche ${fiche} existe`);
  }
  for (const rubrique of ['Le matériel et le terrain', 'Ce que tu relèves', 'Les erreurs à éviter'])
    assert.equal(contenu.split('export const pageDuTest')[0].split(`titre: '${rubrique}'`).length - 1, 3, `« ${rubrique} » sur les trois pages`);
  assert.match(profil, /<Link href=\{`\/app\/bibliotheque\/\$\{page\.fiche\}`\}>La fiche complète ›<\/Link>/);
  assert.match(profil, /page\.slug === 'vitesse-critique' \? saisieVc : page\.slug === 'parole' \? saisieParole : saisieFc2/);
  assert.match(profil, /href=\{lienDuTest\(slug\)\}/, 'les cases de la carte ouvrent leur test');
});

test('retouche 2 : les chiffres des pages sont ceux des fiches', () => {
  // Les fiches écrivent les espaces insécables en clair ou en entités : on les ramène à des espaces.
  const plat = (x) => x.replace(/&nbsp;|&#160;|&#8239;|&thinsp;|[\u00a0\u202f\u2009]/g, ' ');
  const contenu = plat(lire('lib/app/pagesDesTests.ts'));
  const vc = plat(lire('public/bibliotheque/vitesse-critique.html'));
  const parole = plat(lire('public/bibliotheque/test-parole.html'));
  for (const [texte, fiche] of [['15 à 20', vc], ['30 min', vc], ['1 200 m', vc], ['3 600 m', vc], ['3 à 6 mois', vc], ['95 %', vc], ['11,4 km/h', vc],
    ['35 à 45 minutes', parole], ['0,5 km/h', parole], ['de 1 à 30', parole]])
    assert.ok(contenu.includes(texte) && fiche.includes(texte), `« ${texte} » vient de la fiche`);
  assert.match(contenu, /fait une fois ta vitesse critique connue \(test 01\)/, 'la 03 se fait en séance, après la vitesse critique');
});
