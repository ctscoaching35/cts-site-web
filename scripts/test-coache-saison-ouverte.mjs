// Un coaché garde sa saison de coaché quand l'app gratuite est ouverte pour lui (coach, 07/12/2026 : « je n'ai pas ma course »).
//   node --test scripts/test-coache-saison-ouverte.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const saison = lire('lib/app/saisonDonnees.ts');
const courses = lire('app/app/courses/page.tsx');
const accueil = lire('app/app/page.tsx');
const compte = lire('app/app/compte/page.tsx');

test('la saison d’un compte ouvert : un coaché reçoit ce que son coaching connaît, les autres leurs courses seules', () => {
  assert.match(saison, /export async function saisonDuCompteOuvert\(acces: Acces, recherche: Recherche\)/);
  assert.match(saison, /if \(acces\.coache\)/);
  assert.match(saison, /saisonDuCoache\(ctx, await donneesTableau\(ctx\), acces\.mode\)/);
  assert.match(saison, /return saisonDuCompte\(acces\.compteId \?\? '', true\)/);
});

test('l’accueil et la page Courses la lisent pour un compte « gratuit » coaché', () => {
  assert.match(accueil, /saisonDuCompteOuvert\(acces, searchParams\)/);
  assert.ok(!/saisonDuCompte\(acces\.compteId, true\)/.test(accueil));
  assert.match(courses, /genre === 'gratuit' && acces\.coache && supabaseConfigure\(\)/);
  assert.match(courses, /if \(!acces\.coache && !\(await comptePayant\(acces\)\)\)/);
});

test('son compte dit « Compte coaché », pas « Compte gratuit »', () => {
  assert.match(compte, /acces\.coache \? 'Compte coaché' : 'Compte gratuit'/);
});
