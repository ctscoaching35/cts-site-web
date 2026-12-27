/**
 * Le corps des pages (docs/TRAME_VISUELLE.md, §5) sur la famille 3 : l'espace du coach et « Tes données ». L'essai lit la source des écrans.
 * Aucun réseau, aucune donnée d'athlète.
 *
 *   node --test scripts/test-trame-famille3.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8');
const compter = (texte, motif) => (texte.match(motif) ?? []).length;

test('les briques de la famille 3 existent, sans couleur, taille de texte, rayon ni ombre en dur', () => {
  const css = lire('components/app/habillage/habillage.module.css');
  const bloc = css.slice(css.indexOf('Famille 3 (03/12/2026)'));
  for (const classe of ['.menuCoach', '.teteCoach', '.rang.fine', '.corps.outil', '.avecCote.coteDevant > .cote']) assert.ok(bloc.includes(classe), classe);
  assert.doesNotMatch(bloc, /#[0-9A-Fa-f]{3,8}\b|rgba?\(|font-size: [\d.]+(px|rem)|border-radius: (?!999px)[\d.]+(px|rem)|box-shadow: \d/);
});

test('le cadre du coach s’ouvre sur le bandeau : le menu, le titre, le retour et l’action de la page', () => {
  const c = lire('components/app/CadreCoach.tsx');
  assert.match(c, /<header className=\{clsx\(s\.bandeau, s\.court, s\.contours\)\}>/);
  assert.match(c, /<nav aria-label="Espace coach" className=\{s\.menuCoach\}>/);
  assert.match(c, /<Corps className=\{s\.outil\}>\{children\}<\/Corps>/);
  assert.ok(!c.includes('<aside'), 'plus de menu à gauche');
  assert.doesNotMatch(c, /\[#[0-9A-Fa-f]{3,8}\]/);
});

test('chaque page de l’espace coach donne son titre au bandeau, et n’écrit plus de <h1>', () => {
  const pages = ['page.tsx', 'urgent/page.tsx', 'demandes/page.tsx', 'demandes/[id]/page.tsx', 'chiffres/page.tsx', 'series-du-samedi/page.tsx', 'nouveau-coache/page.tsx',
    'nouveau/page.tsx', 'plan/[id]/page.tsx', 'plan/[id]/apercu/page.tsx', 'athlete/[id]/page.tsx'];
  for (const f of pages) {
    const p = lire(`app/app/coach/${f}`);
    assert.match(p, /<CadreCoach actif="[a-z]+"[^>]*? titre=/, f);
    assert.ok(!p.includes('<h1'), f);
  }
});

test('la page d’un athlète : sous la 9.x, deux colonnes sur ordinateur (maquette du 27/12/2026) ; un bouton vert par course à venir', () => {
  const p = lire('app/app/coach/athlete/[id]/page.tsx');
  assert.match(p, /\{v9 \? \(\s*<>[\s\S]{0,900}<PageAthleteEnPause /);
  assert.match(lire('components/app/PageAthleteEnPause.tsx'), /<div className=\{clsx\(h\.avecCote, h\.coteDevant\)\}>\s*<div className=\{h\.principal\}>[\s\S]*<div className=\{h\.cote\}>/);
  assert.ok(!p.includes('<aside className={h.cote}>'));
  assert.match(p, /\{!v9 && identite\}/, 'sous la 8.x, la carte reste en tête');
  for (const [f, titre] of [['VueDEnsemble', 'titre={t.vueDEnsemble}'], ['SonPointDuDimanche', 'titre="Son point du dimanche"'],
    ['CarteSavoir', 'titre={titre}'], ['SemaineQuiArrive', 'titre="Sa semaine qui arrive"']]) {
    assert.ok(lire(`components/app/${f}.tsx`).includes(`<TitreSection ${titre}`), f);
  }
  assert.ok(!lire('components/app/CarteSavoir.tsx').includes("const SURLIGNE = 'rounded-champ bg-ambre-fond"), 'un champ qui manque n’est plus une zone ambre');
  assert.equal(compter(lire('components/app/ObjectifsAVerifier.tsx'), /bg-vert text-blanc/g), 1, 'le seul vert plein : « Générer son plan »');
});

test('« Tes données » et « Nouveau coaché » : des sections, deux colonnes sur ordinateur', () => {
  const d = lire('app/app/donnees/page.tsx');
  assert.match(d, /<div className=\{s\.avecCote\}>\s*<div className=\{s\.principal\}>/);
  assert.equal(compter(lire('components/app/Graphiques.tsx'), /<TitreSection titre="/g), 3);
  const n = lire('components/app/NouveauCoache.tsx');
  assert.match(n, /<DeuxColonnes colonne=\{/);
  assert.equal(compter(n, /<BlocSauge titre="/g), 2);
});

test('l’espace du coach n’écrit plus de taille de texte ni de rayon en dur ; les seules couleurs en dur sont des couleurs d’état', () => {
  const dossier = new URL('../app/app/coach/', import.meta.url);
  const fichiers = readdirSync(dossier, { recursive: true }).filter((f) => String(f).endsWith('.tsx')).map((f) => `app/app/coach/${f}`);
  for (const f of [...fichiers, 'components/app/TableauAthletes.tsx', 'components/app/SemaineQuiArrive.tsx', 'components/app/Graphiques.tsx']) {
    const t = lire(f);
    assert.doesNotMatch(t, /(text|rounded)-\[[\d.]+(rem|px)\]/, f);
    assert.doesNotMatch(t, /\[#(5E5C78|4A4866|3B3957|D6D5E6|E1EFEA|0B4A40)\]/i, f);
  }
});

test('le document de la trame dit la famille 3', () => {
  const d = lire('docs/TRAME_VISUELLE.md');
  assert.match(d, /\*\*La famille 3 \(03\/12\/2026\)\*\*/);
  for (const mot of ['.menuCoach', '.teteCoach', '.coteDevant', 'à la famille 3']) assert.ok(d.includes(mot), mot);
});
