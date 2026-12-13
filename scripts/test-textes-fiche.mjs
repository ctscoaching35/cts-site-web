// Deux textes de la fiche, relevés au tour de l'app (13/12/2026).
//   node --test scripts/test-textes-fiche.mjs
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
const RACINE = new URL('..', import.meta.url).pathname;
registerHooks({ resolve(sp, ctx, next) {
  if (sp.startsWith('@/')) return next(pathToFileURL(`${RACINE}${sp.slice(2)}.ts`).href, ctx);
  try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; }
} });
const { sansMontagne } = await import('../lib/app/courseLibre.ts');
const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('le texte sans trace dit « raide » et « très raide », comme le type de course', () => {
  assert.equal(sansMontagne('(32 m D+/km, course de montagne).'), '(32 m D+/km, course raide).');
  assert.equal(sansMontagne('(60 m D+/km, course de montagne raide).'), '(60 m D+/km, course très raide).');
  assert.match(lire('components/app/courses/DossierCourse.tsx'), /sansMontagne\(r\.profil\.sans_trace\)/);
});

test('sans date, la fiche demande de la choisir', () => {
  assert.match(lire('components/app/courses/FormulaireCourse.tsx'), /Choisis la date de ta course\./);
});
