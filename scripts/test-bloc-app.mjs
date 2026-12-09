// La présentation de l'app sur l'accueil du site (09/12/2026).
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('le bloc de l’app : entre « À propos » et l’offre, et seulement quand l’app est ouverte', () => {
  assert.match(lire('app/page.tsx'), /<About \/>\s*<BlocApp \/>\s*<Offer \/>/);
  assert.match(lire('components/BlocApp.tsx'), /if \(modeAppGratuite\(\) !== 'ouvert'\) return null;/);
});

test('le menu dit « L’app » ; le bloc ne dit rien des plans', () => {
  const c = lire('lib/content.ts');
  assert.match(c, /export const espace = \{ label: 'L’app', href: '\/app' \};/);
  const bloc = c.slice(c.indexOf('export const appOffre'), c.indexOf('export const hero'));
  assert.doesNotMatch(bloc, /\bplans?\b|coach/i);
});

test('l’aperçu est une capture de l’app, présente dans le site', () => {
  assert.match(lire('lib/content.ts'), /image: '\/apercu-app-accueil-2\.jpg'/);
  assert.ok(readFileSync(new URL('../public/apercu-app-accueil-2.jpg', import.meta.url)).length > 10000);
});

test('« Créer la fiche » se lit sur la carte sombre de la prochaine course', () => {
  assert.match(lire('components/app/habillage/habillage.module.css'), /\.prochaine \.rep\.neutre \{ color: var\(--blanc\);/);
});

// Menu du site (coach, 09/12) : le bouton ouvre l'app, plus de lien « L'app » ni de « Commencer » qui double « Contact ».
test('le menu : le bouton ouvre l’app, aucun lien en double', () => {
  const nav = readFileSync(new URL('../components/Nav.tsx', import.meta.url), 'utf8');
  assert.match(nav, /href=\{espace\.href\}[^>]*btn btn-primary/);
  assert.doesNotMatch(nav, /Commencer/);
  assert.doesNotMatch(nav, /\{espace\.label\}/);
});
