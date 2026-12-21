// Un coaché voit la nouvelle app (coach, 06/12/2026) : l'app gratuite, plus « Ton profil de traileur » ; son prénom à l'accueil.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (p) => readFileSync(p, 'utf8');

test('un coaché est compté avec l’app gratuite, marqué coaché, avec son prénom', () => {
  const acces = lire('lib/app/acces.ts');
  assert.match(acces, /const sansPlan = ouvertPourLui && !coach && plans\.every\(\(p\) => p\.coache\);/);
  assert.match(acces, /coache: Boolean\(fiche\) && !coach, prenom: prenomDe\(fiche\?\.nom\)/);
});

test('l’ancien écran de préparation n’est plus atteignable, la demande de coaching non plus', () => {
  for (const p of ['app/app/plan/page.tsx', 'app/app/donnees/page.tsx']) assert.match(lire(p), /if \(acces\.coache && acces\.cas === 'gratuit'\) redirect\('\/app'\);/, p);
  assert.match(lire('app/app/coaching/page.tsx'), /if \(acces\.coache\) redirect\('\/app'\);/);
  assert.equal((lire('lib/app/actionsDemandesCoaching.ts').match(/acces\.cas !== 'gratuit' \|\| acces\.coache/g) || []).length, 2);
  assert.match(lire('app/app/courses/[id]/page.tsx'), /modifiable && !acces\.coache && !\(await aUnPlanAchete\(\)\) && <AllerPlusLoin/);
  // Un acheteur de plan n'a plus l'encart « Aller plus loin » à l'accueil (20/12/2026), comme le coaché.
  assert.match(lire('components/app/AccueilCompte.tsx'), /\{!coache && !acheteur && <PlaceFixe/);
  assert.match(lire('app/app/page.tsx'), /acheteur=\{Boolean\(affiche \|\| aVerifier\)\}/);
});

test('l’accueil dit « Bonjour » avec le prénom quand il est connu, rien sinon', () => {
  assert.match(lire('components/app/AccueilCompte.tsx'), /\{prenom \? `Bonjour \$\{prenom\}` : 'Accueil'\}/);
  assert.match(lire('app/app/page.tsx'), /prenom=\{acces\.prenom \?\? null\}/);
});

test('le profil d’un coaché : « Ton profil de traileur » sous ses tests, sans invitation au coaching', () => {
  const page = lire('app/app/profil/page.tsx');
  assert.match(page, /apres = <ProfilTraileur profil=\{sien\}/);
  assert.match(lire('components/app/ProfilGratuit.tsx'), /\{c && !apres && <AllerPlusLoin/);
  const carte = lire('components/app/ProfilTraileur.tsx');
  assert.match(carte, /titre="Ton profil de traileur"/);
  assert.ok(!/glucides/i.test(carte.replace(/^\s*(\*|\/\/).*$/gm, '')), 'pas de glucides par heure');
});
