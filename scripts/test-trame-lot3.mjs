// Le lot 3 de l'application de la trame (docs/TRAME_VISUELLE.md) : l'accueil de l'athlète et les pages du plan proches s'ouvrent
// sur le bandeau, et leurs classes n'ont plus ni couleur, ni taille, ni rayon, ni ombre en dur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf-8');

test('l’accueil de l’athlète, du coaché et les pages du plan n’ont plus de classe à valeur en dur', () => {
  const fichiers = ['components/app/AccueilAthlete.tsx', 'components/app/AccueilCoache.tsx', 'components/app/TableauDeBord.tsx',
    'app/app/plan/page.tsx', 'app/app/plan/course/page.tsx', 'app/app/plan/zones/page.tsx', 'components/app/courses/DossierObjectif.tsx',
    'components/app/EnTeteCourse.tsx', 'components/app/FichePreparation.tsx'];
  // Les dessins (montagne, route, couleurs de données) gardent leurs valeurs : seules les classes comptent ici.
  for (const f of fichiers) {
    assert.doesNotMatch(lire(f), /\b(text|bg|border|ring|outline)-\[#|\btext-\[[0-9.]+(rem|px)\]|rounded-\[|shadow-\[|\b(text|bg|border)-(teal|sand)\b/, f);
  }
});

test('l’accueil de l’athlète et les pages du plan s’ouvrent sur le bandeau, sans l’ancien en-tête blanc', () => {
  for (const f of ['components/app/AccueilAthlete.tsx', 'app/app/plan/page.tsx', 'app/app/plan/zones/page.tsx']) {
    const src = lire(f);
    assert.match(src, /<Bandeau/, f);
    assert.match(src, /<Titre/, f);
    assert.doesNotMatch(src, /<EnTeteApp|mx-auto max-w-2xl/, f);
  }
  // La page de la course d'un plan (21/12/2026) : la tête de la fiche dans le bandeau, la même que celle de l'app gratuite.
  const dossier = lire('components/app/courses/DossierObjectif.tsx');
  assert.match(dossier, /<Bandeau[^>]*>\s*<TeteDeFiche/);
  assert.match(lire('components/app/courses/DossierCourse.tsx'), /<Bandeau retour=\{retour\}>\s*<TeteDeFiche/);
  for (const f of ['components/app/courses/DossierObjectif.tsx', 'app/app/plan/course/page.tsx']) assert.doesNotMatch(lire(f), /<EnTeteApp|mx-auto max-w-2xl/, f);
  // Les quatre états de l'accueil (sans objectif, préparation arrêtée, entre deux objectifs, accueil complet) passent par le même cadre.
  assert.equal((lire('components/app/AccueilAthlete.tsx').match(/<Cadre ctx=/g) ?? []).length, 4);
});

test('la fiche privée d’une course (hors de l’app) garde son titre ; dans l’app, le titre est dans le bandeau', () => {
  const src = lire('components/app/EnTeteCourse.tsx');
  assert.match(src, /sansTitre = false/);
  // Dans l'app, la fiche d'une course de préparation a la trame de la page d'une course (21/12/2026) : son titre est dans le bandeau.
  assert.match(lire('app/app/plan/course/page.tsx'), /<PageDuPlan ctx=\{ctx\} fiche=\{ficheDePreparation\(fiche, course\)\}/);
  assert.match(lire('components/app/courses/DossierObjectif.tsx'), /<EnTeteCourse surtitre="" nom=\{fiche\.nom\} lignes=\{fiche\.lignes\} sansTitre \/>/);
});
