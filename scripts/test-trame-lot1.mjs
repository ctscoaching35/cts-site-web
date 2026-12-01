// Le lot 1 de l'application de la trame (docs/TRAME_VISUELLE.md) : les trois dernières fiches, les calculateurs par une peau, les documents légaux.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf-8');

test('les fiches checklist, rpe et zones sont habillées, et leur tableau de texte reste à gauche', () => {
  const src = lire('lib/app/ficheNative.ts');
  const liste = /FICHES_HABILLEES = \[([^\]]*)\]/.exec(src)[1];
  for (const slug of ['checklist', 'rpe', 'zones']) assert.ok(liste.includes(`'${slug}'`), slug);
  assert.match(src, /FICHES_TABLEAUX_TEXTE = \['checklist', 'rpe', 'zones'\]/);
  const css = lire('components/app/habillage/fiche.module.css');
  for (const classe of ['.coche', '.comprendre', '.terrain', 'table.zones']) assert.ok(css.includes(classe), classe);
});

test('la peau des calculateurs : aucune valeur à elle, que des jetons de la trame, tous copiés par le cadre', () => {
  const peau = lire('public/app/peau-calculateur.css');
  assert.doesNotMatch(peau, /#[0-9A-Fa-f]{3,8}\b|rgba?\(|font-size: [\d.]+(px|rem)|border-radius: (?!999px|2px)[\d.]+(px|rem)/, 'ni couleur, ni taille, ni rayon en dur (hors pastille et tiret)');
  const cadre = lire('components/app/CadreSite.tsx');
  const copies = new Set(/JETONS_PEAU = \[([^\]]*)\]/.exec(cadre)[1].match(/'([a-z-]+)'/g).map((x) => `--${x.slice(1, -1)}`));
  const habillage = lire('components/app/habillage/habillage.module.css');
  const utilises = new Set([...peau.matchAll(/var\((--[a-z-]+)\)/g)].map((m) => m[1]));
  utilises.delete('--courbes');
  assert.ok(utilises.size > 20);
  for (const jeton of utilises) {
    assert.ok(copies.has(jeton), `${jeton} est copié dans la page du cadre`);
    assert.ok(habillage.includes(`${jeton}:`), `${jeton} existe dans la feuille de l'habillage`);
  }
});

test('les calculateurs s’ouvrent avec la peau, sans que la page du site ni son calcul changent', () => {
  for (const p of ['app/app/calculateurs/[slug]/page.tsx', 'app/app/courses/[id]/nutrition/page.tsx', 'components/app/courses/Visiteur.tsx']) {
    assert.match(lire(p), /<CadreSite[\s\S]*?\bpeau\b/, p);
  }
  assert.match(lire('components/app/CadreSite.tsx'), /peau-calculateur\.css/);
  for (const p of ['public/calculateur.html', 'public/calculateur-nutrition.html']) assert.doesNotMatch(lire(p), /peau-calculateur/, `${p} reste celle du site`);
});

test('un document légal se lit dans la trame, avec le texte de la page du site et ses renvois dans l’app', () => {
  const page = lire('app/app/document/[slug]/page.tsx');
  assert.match(page, /import\('@\/app\/cgv\/page'\)/);
  assert.match(page, /<Bandeau sousCarte/);
  assert.match(page, /<CarteLecture>/);
  assert.doesNotMatch(page, /<CadreSite/);
  assert.match(page, /slug === 'cgv' && !\(await plansVisibles\(\)\)/, 'les CGV restent derrière la porte des plans');
  assert.match(lire('components/app/LiensDansApp.tsx'), /\/app\/document\//);
});
