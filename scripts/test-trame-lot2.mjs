// Le lot 2 de l'application de la trame (docs/TRAME_VISUELLE.md) : les jetons deviennent des noms pour toute la page de l'app,
// les pages et les briques de Ui.tsx s'en servent, les pages sans bandeau l'ont pris.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf-8');

test('les noms de Tailwind ne valent que des jetons définis dans la feuille de l’habillage, posés sur la page entière', () => {
  const css = lire('components/app/habillage/habillage.module.css');
  assert.match(css, /\.racine, \.jetons \{/);
  const conf = lire('tailwind.config.ts');
  const utilises = new Set([...conf.matchAll(/var\(--([a-z-]+)\)/g)].map((m) => m[1]).filter((n) => n !== 'font-montserrat'));
  assert.ok(utilises.size > 25);
  // fontSize est construit : t-<nom>.
  for (const n of ['micro', 'sur', 'note', 'detail', 'texte', 'fort', 'champ', 'chiffre', 'carte', 'bande', 'section', 'page', 'accueil']) utilises.add(`t-${n}`);
  for (const jeton of utilises) assert.ok(css.includes(`--${jeton}:`), `jeton --${jeton}`);
  assert.match(lire('app/app/layout.tsx'), /\$\{h\.jetons\}/);
});

test('Ui.tsx et les pages alignées n’ont ni couleur, ni taille, ni rayon, ni ombre en dur', () => {
  const fichiers = ['components/app/Ui.tsx', 'components/app/SelecteurPlan.tsx', 'components/app/Installation.tsx', 'app/app/donnees/page.tsx',
    'app/app/bienvenue/page.tsx', 'app/app/objectif/nouveau/page.tsx', 'app/app/profil/page.tsx', 'app/app/compte/page.tsx',
    'app/app/courses/page.tsx', 'components/app/saison/CalendrierSaison.tsx', 'components/app/FormulaireMeConnecter.tsx'];
  for (const f of fichiers) {
    assert.doesNotMatch(lire(f), /#[0-9A-Fa-f]{6}\b|\b(text|bg|border|ring)-\[#|\btext-\[[0-9.]+(rem|px)\]|rounded-\[|shadow-\[|rgba?\(/, f);
  }
});

test('« Tes données », « Bienvenue » et « Nouvel objectif » s’ouvrent sur le bandeau, sans l’ancien en-tête blanc', () => {
  for (const f of ['app/app/donnees/page.tsx', 'app/app/bienvenue/page.tsx', 'app/app/objectif/nouveau/page.tsx']) {
    const src = lire(f);
    assert.match(src, /<Bandeau/, f);
    assert.match(src, /<Titre/, f);
    assert.doesNotMatch(src, /<EnTeteApp|min-h-screen bg-sand/, f);
  }
});

test('un seul bouton vert par écran : « Aller m’inscrire », « Installer l’app » et « Une course sur route » sont secondaires', () => {
  assert.match(lire('components/app/saison/CalendrierSaison.tsx'), /clsx\(s\.btn, s\.contour, s\.press\)\} href=\{c\.lien\}/);
  assert.match(lire('components/app/Installation.tsx'), /BOUTON_SECONDAIRE\} w-full/);
  assert.match(lire('app/app/objectif/nouveau/page.tsx'), /<Bouton href=\{route\} ton="contour">/);
});
