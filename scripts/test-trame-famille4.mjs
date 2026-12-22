/**
 * Le corps des pages (docs/TRAME_VISUELLE.md, §5) sur la famille 4 : les pages de l'acheteur d'un plan (accueil de l'athlète, « Ta
 * préparation », dossier de course, « Tes tests », veto, « Sans plan »). L'essai lit la source des écrans. Aucun réseau, aucune donnée d'athlète.
 *
 *   node --test scripts/test-trame-famille4.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8');
const EN_DUR = /\b(text|bg|border|ring|outline|accent)-\[#|\btext-\[[0-9.]+(rem|px)\]|rounded-\[|shadow-\[|\b(text|bg|border|outline|accent)-(teal|sand)\b|stroke="#/;

test('les briques de la famille 4 existent, sans couleur, taille de texte, rayon ni ombre en dur', () => {
  const css = lire('components/app/habillage/habillage.module.css');
  const bloc = css.slice(css.indexOf('Famille 4 (03/12/2026)'));
  assert.ok(bloc.length > 500, 'le bloc de la famille 4 est dans la feuille');
  for (const classe of ['.avant {', '.avant:empty, .cote:empty { display: none; }', '.avecCote.coteDevant > .avant', '.avecCote.coteDevant.suit > .cote']) {
    assert.ok(bloc.includes(classe), classe);
  }
  assert.doesNotMatch(bloc, /#[0-9a-fA-F]{3,8}\b|rgba?\(|font-size: \d|border-radius: \d+px|box-shadow: \d/);
});

test('l’accueil de l’athlète : ce qui est à faire devant, l’objectif dans la colonne, le reste à gauche ; les états courts gardent une colonne', () => {
  const a = lire('components/app/AccueilAthlete.tsx');
  assert.match(a, /<Cadre ctx=\{ctx\} nom=\{nom\} avant=\{aFaire\} cote=\{objectif\}>/);
  assert.match(a, /<Page className=\{cote \? undefined : s\.etroite\}>/);
  assert.match(a, /clsx\(s\.avecCote, s\.coteDevant, s\.suit\)/);
  // L'ordre écrit est celui du téléphone : à faire, l'objectif, puis sa semaine.
  const i = (m) => a.indexOf(m);
  assert.ok(i('<div className={s.avant}>') < i('<aside className={s.cote}>') && i('<aside className={s.cote}>') < i('<div className={s.principal}>'));
  const aFaire = a.slice(i('const aFaire = ('), i('const objectif = ('));
  assert.ok(aFaire.includes('<ConfirmationCharge') && aFaire.includes('<PourBienDemarrer'));
  const objectif = a.slice(i('const objectif = ('), i('<Cadre ctx={ctx} nom={nom} avant='));
  assert.ok(objectif.includes('<CarteObjectif') && objectif.includes('<CarteSaison') && !objectif.includes('<CetteSemaine'));
});

test('les pièces de l’accueil : des titres de section, un bouton clair sur l’indigo, plus de surtitre ambre', () => {
  const t = lire('components/app/TableauDeBord.tsx');
  for (const titre of ['<TitreSection titre="Ta semaine"', '<TitreSection titre="Tes courses de préparation" />', "'Les fiches de la semaine' : 'La fiche de la semaine'"]) {
    assert.ok(t.includes(titre), titre);
  }
  assert.doesNotMatch(t, /<Surtitre>Ta semaine<|<Surtitre>Tes courses de préparation<|<Surtitre ton="ocre">/);
  assert.match(t, /<Bouton ton="clair" href=\{action\.href\}>\{action\.texte\}<\/Bouton>/);
  assert.match(t, /<Bouton ton="contour" href=\{ajout\}>\+ Ajouter une course<\/Bouton>/);
  assert.doesNotMatch(t, /\bBOUTON\b/, 'plus de bouton vert dans les pièces de l’accueil');
});

test('« Ta préparation », le dossier de course et « Tes tests » : deux colonnes sur ordinateur, l’ordre du téléphone gardé', () => {
  const plan = lire('app/app/plan/page.tsx');
  assert.match(plan, /<Page className=\{plan\.fond \? s\.etroite : undefined\}>/);
  assert.match(plan, /<Corps className=\{plan\.fond \? undefined : clsx\(s\.avecCote, s\.coteDevant, s\.suit\)\}>/);
  const i = (m) => plan.indexOf(m);
  assert.ok(i('<SelecteurPlan') < i('<aside className={s.cote}>') && i('<aside className={s.cote}>') < i('<CarteMontagne')
    && i('<CarteMontagne') < i('titre="Ta fiche de course"') && i('titre="Ta fiche de course"') < i('<div className={s.principal}>')
    && i('<div className={s.principal}>') < i('<SemainesDuPlan'));
  for (const titre of ['Ta préparation, bloc par bloc', 'Tes courses de préparation', 'Tes objectifs majeurs']) {
    assert.ok(plan.includes(`<TitreSection titre="${titre}" />`), titre);
  }
  assert.doesNotMatch(plan, /<Surtitre/);
  assert.ok(lire('components/app/SemainesDuPlan.tsx').includes('<TitreSection titre="Tes semaines, une à une" />'));
  for (const f of ['app/app/plan/zones/page.tsx']) {
    const src = lire(f);
    assert.match(src, /<Corps className=\{clsx\(s\.avecCote, s\.coteDevant, s\.suit\)\}>/, f);
    assert.ok(src.indexOf('<aside className={s.cote}>') < src.indexOf('<div className={s.principal}>'), f);
  }
  // Le dossier de course (21/12/2026) : les deux colonnes de la page d'une course, la colonne de droite d'abord sur téléphone.
  const dossier = lire('components/app/courses/DossierObjectif.tsx');
  assert.match(dossier, /<Corps className=\{cote \? clsx\(s\.avecCote, s\.coteDevant\) : undefined\}>/);
  assert.ok(dossier.indexOf('<div className={s.cote}>') < dossier.indexOf('<div className={s.principal}>'));
});

test('les pages et les pièces de la famille 4 n’ont plus de valeur en dur', () => {
  for (const f of ['components/app/SemainesDuPlan.tsx', 'components/app/ConfirmationCharge.tsx', 'components/app/PourBienDemarrer.tsx',
    'components/app/FormulaireZones.tsx', 'app/app/garder/page.tsx', 'app/app/sans-plan/page.tsx', 'app/app/plan/page.tsx', 'app/app/plan/zones/page.tsx']) {
    assert.doesNotMatch(lire(f), EN_DUR, f);
  }
});

test('la confirmation de charge : des champs de 48 px et de 16 px dans un bloc sauge', () => {
  const c = lire('components/app/ConfirmationCharge.tsx');
  assert.match(c, /!min-h-12 font-normal \$\{CHAMP\}/);
  assert.match(c, /<BlocSauge><div className="grid sm:grid-cols-2 gap-3">/);
});

test('le veto et « Sans plan » : une colonne lisible, rien posé sur le fond ; aucune porte ni condition n’a bougé', () => {
  const g = lire('app/app/garder/page.tsx');
  assert.match(g, /<Page className=\{s\.etroite\}>/);
  assert.match(g, /<BlocSauge><p>/);
  assert.match(g, /<Bouton ton="contour" href="\/app">‹ Retour à l’app<\/Bouton>/);
  assert.match(g, /const valide = plan && seance && \(demonstration \? estPlanDeDemonstration\(plan\) : \/\^\[0-9a-f-\]\{36\}\$\/\.test\(plan\)\) && \/\^S\\d\+-\[a-z\]\+\$\/\.test\(seance\);/);
  const sp = lire('app/app/sans-plan/page.tsx');
  assert.match(sp, /\{ouvert && <Link href="\/plan\?depuis=app"/, 'le bouton du plan reste derrière planOuvert');
  assert.match(sp, /<Carte className="space-y-2">\s*<p className="text-t-note text-gris">Connecté avec/);
  // Les portes des plans : rien de la famille 4 n'y touche.
  assert.match(lire('lib/app/demonstrationPorte.ts'), /export const demonstrationOuverte = \(\) => demonstrationCoachOuverte\(\);/);
});

test('aucun texte de la famille 4 n’invite l’acheteur à échanger avec le coach', () => {
  for (const f of ['components/app/TableauDeBord.tsx', 'components/app/ConfirmationCharge.tsx', 'app/app/garder/page.tsx', 'app/app/sans-plan/page.tsx',
    'components/app/courses/DossierObjectif.tsx']) {
    assert.doesNotMatch(lire(f), /écris[- ]\w+ à ton coach|contacte ton coach|échange avec ton coach|parles?-en à ton coach/i, f);
  }
});

test('/app/trame montre les briques des familles 3 et 4', () => {
  const t = lire('components/app/habillage/Trame.tsx');
  for (const mot of ['s.avant', 's.coteDevant, s.suit', 's.menuCoach', 's.teteCoach', 's.rang, s.fine', 'id="devant"', 'id="coach"']) assert.ok(t.includes(mot), mot);
});

test('le document de la trame dit la famille 4', () => {
  const d = lire('docs/TRAME_VISUELLE.md');
  assert.match(d, /\*\*La famille 4 \(03\/12\/2026\)\*\*/);
  for (const mot of ['`.avant`', '`.suit`', 'à la famille 4', 'components/plan/Questionnaire.tsx']) assert.ok(d.includes(mot), mot);
  assert.ok(d.split('\n').length <= 250);
});
