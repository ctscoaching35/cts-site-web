/**
 * Le corps des pages (docs/TRAME_VISUELLE.md, §5 ; décisions du coach du 03/12/2026, « Tout A »), appliqué à « Ton profil » du coaché :
 * la phrase d'introduction, l'ordre tant qu'il manque une réponse, les pastilles, les blocs sauge, une seule zone ambre.
 * Les écrans vivent dans des composants : l'essai lit leur source. Aucun réseau, aucune donnée d'athlète.
 *
 *   node --test scripts/test-profil-trame.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8');

test('la phrase d’introduction du profil d’entraînement est celle du 03/12, l’ancienne a disparu', () => {
  const p = lire('app/app/profil/page.tsx');
  assert.ok(p.includes('Ce dont ta préparation a besoin : tes deux critères, ta côte et ta semaine habituelle. Tu peux le modifier quand tu veux.'));
  assert.ok(!p.includes('À remplir une fois'));
});

test('tant qu’il manque une réponse : « À compléter », le profil d’entraînement, puis la carte d’identité ; tout rempli, l’ordre d’avant', () => {
  const p = lire('app/app/profil/page.tsx');
  const aFaire = p.slice(p.indexOf('if (incomplet) {'), p.indexOf('<Page className={s.profilCote}>'));
  const ordre = ['<ACompleter', '{carteEntrainement}', "{identite('h2')}", '{cartesTests}'].map((m) => aFaire.indexOf(m));
  assert.ok(ordre.every((i) => i > 0) && ordre.every((i, n) => n === 0 || i > ordre[n - 1]), String(ordre));
  assert.match(p, /const incomplet = manquants\.length > 0;/);
  const rempli = p.slice(p.indexOf('<Page className={s.profilCote}>'));
  assert.ok(rempli.indexOf("{identite('h1')}") < rempli.indexOf('{cartesTests}') && rempli.indexOf('{cartesTests}') < rempli.indexOf('{carteEntrainement}'));
  // Une seule photo de détail par page, entre deux sections.
  assert.equal((p.match(/<Photo /g) ?? []).length, 1);
  assert.match(p, /<Photo fichier="chaussures" detail /);
});

test('dans le profil du coaché, les questions courtes sont des pastilles ; la fiche du coach garde ses listes', () => {
  const f = lire('components/app/ProfilAthlete.tsx');
  for (const champ of ['"terrain_quotidien"', '"jour_sl"', '"freq_hebdo"']) assert.ok(f.includes(`<input type="radio" name=${champ}`), champ);
  assert.match(f, /\{CRITERES\.map\(\(q\) => \(\s*<label[\s\S]{0,400}?<select name=\{q\.champ\}/);
  assert.match(f, /\{!moi && \(\s*<div className="grid grid-cols-2 gap-2\.5">\s*<label \{\.\.\.ancre\('jour_sl'\)\}[\s\S]{0,200}?<select name="jour_sl"/);
  // Un seul repère par champ à compléter : le point ambre, plus de pastille « à compléter ».
  assert.ok(f.includes('className={s.aFaire}') && !f.includes('bg-ambre-fond'));
});

test('la feuille porte les pastilles à bouton radio, le bloc sauge et le point ambre, sans valeur en dur ; la trame le dit', () => {
  const css = lire('components/app/habillage/habillage.module.css');
  const corps = css.slice(css.indexOf('Le corps des pages'));
  for (const regle of ['.chip:has(input:checked)', '.blocSauge', '.blocTitre', '.aFaire', '.photo.detail img', '.profilACompleter']) assert.ok(corps.includes(regle), regle);
  assert.doesNotMatch(corps, /#[0-9A-Fa-f]{3,6}\b/);
  const trame = lire('docs/TRAME_VISUELLE.md');
  const section = trame.slice(trame.indexOf('## 5. Le corps des pages'), trame.indexOf('## 6.'));
  assert.ok(section.split('\n').length <= 40);
  for (const mot of ['TitreSection', '<Photo detail>', '.blocSauge', '.chip', '.aFaire']) assert.ok(section.includes(mot), mot);
});
