// Retours de coachés du 08/12/2026 : la fiche d'une course, et la proposition d'un objectif bloquée par « ton e-mail ».
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('un coaché, app ouverte, crée ses fiches depuis la page de sa course', () => {
  const p = lire('app/app/courses/page.tsx');
  assert.match(p, /const peutCreer = genre === 'gratuit' && Boolean\(acces\.coache\)/);
  assert.match(p, /creerDossier=\{peutCreer \? '\/app\/courses\/nouvelle' : null\}/);
});

test('la demande d’objectif d’un coaché part avec son adresse', () => {
  assert.match(lire('app/app/objectif/nouveau/page.tsx'), /<Questionnaire coach demande emailCoach=\{String\(data\?\.claims\?\.email \?\? ''\)\}/);
});

test('ce que lit le coaché : son coach voit sa course, et pas le relevé Nolio écrit pour le coach', () => {
  assert.match(lire('components/app/saison/CalendrierSaison.tsx'), /const RESTE_ICI = 'Ton coach la voit aussi\.';/);
  assert.doesNotMatch(lire('app/app/objectif/nouveau/page.tsx'), /noteCharge/);
});

test('un coaché ne propose plus d’objectif : il ajoute sa course', () => {
  assert.match(lire('app/app/courses/page.tsx'), /proposerObjectif=\{null\} ajoutOuvert=\{\(await searchParams\)\.ajout === '1'\}/);
  const p = lire('app/app/objectif/nouveau/page.tsx');
  assert.match(p, /const DEMANDE_DU_COACHE_RETIREE: boolean = true;/);
  assert.match(p, /if \(fiche && DEMANDE_DU_COACHE_RETIREE\) redirect\('\/app\/courses\?ajout=1'\);/);
});
