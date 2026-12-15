/**
 * Le corps des pages (docs/TRAME_VISUELLE.md, §5) sur la famille 1 : les pages communes au compte gratuit et au coaché
 * (page d'une course, ajout, « Nouvelle course », fiche de course, calculateurs) et la page /app/trame.
 * Les écrans vivent dans des composants : l'essai lit leur source. Aucun réseau, aucune donnée d'athlète.
 *
 *   node --test scripts/test-trame-famille1.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8');
const compter = (texte, motif) => (texte.match(motif) ?? []).length;

test('les briques de la famille 1 existent, sans couleur, taille de texte, rayon ni ombre en dur', () => {
  assert.match(lire('components/app/habillage/Briques.tsx'), /export function BlocSauge\(/);
  const css = lire('components/app/habillage/habillage.module.css');
  const bloc = css.slice(css.indexOf('Le corps des pages, famille 1'));
  assert.ok(bloc.length > 500, 'le bloc de la famille 1 est dans la feuille');
  for (const classe of ['.principal', '.cote', '.groupe', '.avecCote', '.blocCorps', '.resumeBlocs', '.actions']) assert.ok(bloc.includes(classe), classe);
  assert.doesNotMatch(bloc, /#[0-9A-Fa-f]{3,8}\b|rgba?\(|font-size: [\d.]+(px|rem)|border-radius: (?!999px)[\d.]+(px|rem)|box-shadow: \d/);
});

test('la page d’une course : trois sections à tiret menthe, sa fiche en blocs sauge, deux colonnes sur ordinateur', () => {
  const p = lire('components/app/saison/CalendrierSaison.tsx');
  const page = p.slice(p.indexOf('function PageCourse('), p.indexOf('function Champ('));
  for (const titre of ['Sa fiche', 'Ton inscription', 'Sa place dans ta saison']) assert.ok(page.includes(`<TitreSection titre="${titre}"`), titre);
  assert.match(page, /aGauche && aDroite \? s\.avecCote/);
  assert.ok(page.indexOf('className={s.principal}') < page.indexOf('className={s.cote}'), 'la fiche avant la colonne de droite (ordre du téléphone)');
  assert.equal(compter(page, /<li className=\{s\.blocSauge\}>/g), 3, 'parcours, effort, nutrition');
  // Un seul bouton vert dans la carte de la fiche : « Sa nutrition » est en contour.
  assert.match(page, /clsx\(s\.btn, s\.press\)\} href=\{c\.fiche!\}/);
  assert.match(page, /clsx\(s\.btn, s\.contour, s\.press\)\} href=\{c\.nutrition\}/);
  // Plus de carte « Sa fiche » qui redit le titre de sa section.
  assert.ok(!p.includes('<h2 className={s.cT}>Sa fiche'));
});

test('l’ajout d’une course : l’inscription en pastilles, plus de liste déroulante', () => {
  const p = lire('components/app/saison/CalendrierSaison.tsx');
  const ajout = p.slice(p.indexOf('function Ajout('));
  assert.ok(!ajout.includes('<select'));
  assert.match(ajout, /role="radiogroup" aria-labelledby="ajout-inscription"/);
  assert.match(ajout, /className=\{s\.chip\} role="radio" aria-checked=\{v\.etat === cle\}/);
});

test('« Nouvelle course » et la création de la fiche : une carte, des blocs sauge, un seul bouton vert, plus de point ambre ni de « à compléter » (coach, 06/12/2026 : la fiche est une option)', () => {
  const p = lire('components/app/courses/FormulaireCourse.tsx');
  assert.equal(compter(p, /<form onSubmit=\{valider\} className=\{s\.carte\}>/g), 2, 'la carte est le formulaire, dans les deux cas');
  assert.equal(compter(p, /type="submit"/g), 1);
  for (const titre of ['Sa trace GPX', 'Tes repères', 'Ton temps visé', 'Sa distance et son dénivelé']) assert.ok(p.includes(`<BlocSauge titre="${titre}"`), titre);
  assert.ok(!p.includes('aFaire') && !p.includes('à compléter</span>') && !p.includes('Il manque'), 'aucun mot ni point d’alerte');
  assert.match(p, /<TitreSection titre="Sa fiche" \/>/);
  // Les cercles ambre en pointillé ont disparu : une ligne de la liste est cochée, ce qui manque est un bloc.
  assert.ok(!p.includes('s.vide'));
});

test('la fiche de course : chaque volet en sections à tiret menthe, sans l’ancienne carte à surtitre', () => {
  const p = lire('components/app/courses/DossierCourse.tsx');
  assert.ok(!p.includes('<Partie') && !p.includes('titreDeSection') && !p.includes('<Surtitre'));
  assert.equal(compter(p, /<TitreSection /g), 5, 'deux sections par volet, une seule pour l’effort du jour J (15/12/2026)');
  assert.equal(compter(p, /className=\{s\.groupe\}/g), 5);
  for (const titre of ['Le type de ta course', 'Profil de la course', 'Ton effort le jour J', 'Ta nutrition en course', 'À lire avant ta course']) {
    assert.ok(p.includes(`<TitreSection titre="${titre}"`), titre);
  }
  for (const titre of ['Selon le terrain', 'Tes zones']) assert.ok(p.includes(`<BlocSauge titre="${titre}"`), titre);
  assert.ok(!p.includes('<Photo'), 'pas de photo de détail sur une page outil');
});

test('les calculateurs : deux colonnes sur ordinateur par la peau seule ; le cadre garde le retour de la trame et ne redit pas le titre', () => {
  const peau = lire('public/app/peau-calculateur.css');
  const ordi = peau.slice(peau.indexOf('Ordinateur (« Le corps des pages »'));
  assert.match(ordi, /@media \(min-width: 1024px\) \{[\s\S]*body main \{ display: grid;/);
  assert.match(ordi, /body main:not\(:has\(> \.resultat\)\) > section:not\(\.test\) \{[^}]*position: sticky/);
  assert.match(ordi, /body #consignes \{ display: grid;/);
  const cadre = lire('components/app/CadreSite.tsx');
  assert.match(cadre, /className=\{clsx\(s\.lienClair, s\.press\)\}/);
  assert.match(cadre, /\{!peau && <span/);
  assert.doesNotMatch(cadre, /#[0-9A-Fa-f]{6}\b|text-\[[\d.]+rem\]/);
  for (const page of ['public/calculateur.html', 'public/calculateur-nutrition.html']) assert.doesNotMatch(lire(page), /peau-calculateur/, `${page} reste celle du site`);
});

test('/app/trame montre les briques du corps des pages', () => {
  const p = lire('components/app/habillage/Trame.tsx');
  assert.match(p, /<Section id="corps" titre="Le corps des pages"/);
  assert.match(p, /<label key=\{j\} className=\{s\.chip\}><input type="radio"/);
  assert.match(p, /<BlocSauge titre="Ton temps visé" aFaire>/);
  assert.match(p, /<Photo detail fichier="chaussures"/);
  assert.match(p, /className=\{s\.avecCote\}/);
  const doc = lire('docs/TRAME_VISUELLE.md');
  for (const mot of ['`BlocSauge`', '`.avecCote`', 'La famille 1 (03/12/2026)', 'Fait à la famille 1']) assert.ok(doc.includes(mot), mot);
});
