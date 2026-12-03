/**
 * Les reprises du 03/12/2026 après les familles 3 et 4 (choix « Tout A » du coach) : une seule zone ambre sur la carte
 * d'identité d'un athlète, un seul bouton vert dans « Tes tests », et la liste « Mes athlètes » sur téléphone (le mot va à
 * la ligne au lieu de passer sous un nom long). L'essai lit la source des écrans. Aucun réseau, aucune donnée d'athlète.
 *
 *   node --test scripts/test-trame-reprises-03-12.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8');

test('carte d’identité : « À contacter » et « À compléter » dans une seule carte ambre', () => {
  const c = lire('components/app/CarteIdentite.tsx');
  assert.equal((c.match(/<Carte attention/g) ?? []).length, 1);
  assert.match(c, /\(contacter\.length > 0 \|\| manque\.length > 0\) && \(\s*<Carte attention surtitre=\{manque\.length > 0 \? 'À compléter' : undefined\}>/);
  assert.match(c, /\{contacter\.length > 0 && <p className=\{c\.valeur\}>À contacter : /);
  assert.match(c, /\{manque\.length === 0 && \(\s*<Carte><p className=\{c\.valeur\}>Dossier complet<\/p><\/Carte>/);
});

test('« Tes tests » : un seul bouton vert, celui du premier test ouvert sans valeur', () => {
  const p = lire('app/app/plan/zones/page.tsx');
  assert.match(p, /const premier = tests\.find\(\(t\) => !valeurAffichee\(t\.cle, profil\) && testOuvert\(t\.cle, zones, profil\)\)\?\.cle \?\? null;/);
  assert.match(p, /principal=\{t\.cle === premier\}/);
  const f = lire('components/app/FormulaireZones.tsx');
  assert.match(f, /principal = true,/);
  assert.match(f, /className=\{principal \? BOUTON : BOUTON_SECONDAIRE\}/);
});

test('« Mes athlètes » sur téléphone : la ligne passe à la ligne, le nom garde sa largeur', () => {
  const l = lire('components/app/ListeSimple.tsx');
  assert.ok(l.includes("const classe = 'flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1 min-h-14 px-4 py-2 hover:bg-creme';"));
  assert.ok(l.includes('<Link href={page} className="min-w-0 flex-auto min-h-11 flex items-center">{nom}</Link>'));
  assert.ok(l.includes('<span className="min-w-0 flex-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-t-fort font-bold text-indigo">'));
});

test('les tests de l\'app gratuite : le badge « à faire » a son propre style, le point ambre reste seul à s\'appeler aFaire', () => {
  const css = readFileSync('components/app/habillage/habillage.module.css', 'utf8');
  assert.equal(css.split('\n').filter((l) => /^\.aFaire \{/.test(l)).length, 1);
  assert.match(css, /^\.etatTest \{[^}]*white-space: nowrap/m);
  assert.match(readFileSync('components/app/ProfilGratuit.tsx', 'utf8'), /className=\{s\.etatTest\}>\{etat\}/);
});
