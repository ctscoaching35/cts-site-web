/**
 * Le corps des pages (docs/TRAME_VISUELLE.md, §5) sur la famille 2 : le compte, « Me connecter », « Aller plus loin », la demande de
 * coaching, « Bienvenue », « Nouvel objectif ». L'essai lit la source des écrans. Aucun réseau, aucune donnée d'athlète.
 *
 *   node --test scripts/test-trame-famille2.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8');
const compter = (texte, motif) => (texte.match(motif) ?? []).length;

test('les briques de la famille 2 existent, sans couleur, taille de texte, rayon ni ombre en dur', () => {
  assert.match(lire('components/app/habillage/Briques.tsx'), /export function DeuxColonnes\(/);
  const css = lire('components/app/habillage/habillage.module.css');
  const bloc = css.slice(css.indexOf('Famille 2 (03/12/2026)'));
  for (const classe of ['.saisieLongue', '.choixLong', '.caseMoment']) assert.ok(bloc.includes(classe), classe);
  assert.doesNotMatch(bloc, /#[0-9A-Fa-f]{3,8}\b|rgba?\(|font-size: [\d.]+(px|rem)|border-radius: (?!999px)[\d.]+(px|rem)|box-shadow: \d/);
  const trame = lire('components/app/habillage/Trame.tsx');
  for (const classe of ['s.saisieLongue', 's.choixLong', 's.caseMoment']) assert.ok(trame.includes(classe), `/app/trame montre ${classe}`);
});

test('le compte : des sections à tiret menthe, deux colonnes, les réglages en blocs sauge', () => {
  const p = lire('app/app/compte/page.tsx');
  for (const titre of ['Tes réglages', 'Ton coach', 'Nolio et tes données', 'L’app']) assert.ok(p.includes(`<TitreSection titre="${titre}"`), titre);
  assert.equal(compter(p, /<TitreSection titre="Ta connexion" \/>/g), 2, 'gratuit, puis coaché ou acheteur');
  assert.equal(compter(p, /<Corps className=\{s\.avecCote\}>/g), 2);
  assert.ok(!p.includes('s.colonnes') && !p.includes('CarteSombre'), 'plus de pile de cartes en deux colonnes égales');
  assert.match(p, /<BlocSauge titre="Tes données" aFaire=\{!d\.accord\}>/, 'sans accord : le point ambre');
  // Se déconnecter est secondaire (contour) ; aucun bouton vert sur cette page de réglages.
  assert.equal(compter(p, /<Carte><Deconnexion contour \/><\/Carte>/g), 2);
  const r = lire('components/app/ReglagesGratuit.tsx');
  assert.equal(compter(r, /<BlocSauge titre=/g), 3, 'les e-mails, la demande, la demande effacée');
  assert.ok(!r.includes('<Carte'), 'les réglages ne portent plus leur carte : la page les range dans une seule');
});

test('la carte « Installer l’app » : pas de carte quand il n’y a rien à dire', () => {
  const i = lire('components/app/Installation.tsx');
  assert.match(i, /if \(!appareil\) return null;\n  const carte = /, 'rien avant de connaître l’appareil : ni carte ni titre');
  assert.match(lire('app/app/compte/page.tsx'), /<Installation titre="Installer l’app" \/>/);
});

test('l’avertissement santé de l’acheteur : l’encadré d’attention, au compte et à « Bienvenue »', () => {
  const t = lire('components/app/Texte.tsx');
  const a = t.slice(t.indexOf('export function Avertissement('));
  assert.match(a, /border-ambre-bord bg-ambre-fond/);
  assert.ok(!/text-vert|text-teal/.test(a), 'jamais de vert et d’ambre dans la même carte');
  assert.match(lire('app/app/bienvenue/page.tsx'), /<Avertissement avertissement=\{plan\.avertissement\} \/>/);
  assert.match(lire('app/app/compte/page.tsx'), /\{!ctx\.coache && <Avertissement /, 'jamais pour un coaché');
});

test('« Me connecter » : une carte, les accords en blocs sauge avant le bouton vert, « Ce qui est gardé » en section', () => {
  const f = lire('components/app/FormulaireMeConnecter.tsx');
  const page = f.slice(f.lastIndexOf('<Page className={s.etroite}>'));
  assert.equal(compter(page, /<BlocSauge>/g), 2, 'les e-mails de CTS, la FC');
  assert.ok(page.indexOf('<BlocSauge>') < page.indexOf('Recevoir mon code'), 'le bouton au bout de la carte');
  assert.match(page, /<TitreSection titre="Ce qui est gardé" \/>/);
  assert.ok(!page.includes('<Carte'));
});

test('« Aller plus loin » : la photo des coachs entière à côté de sa section ; rien du plan hors de planOuvert', () => {
  const p = lire('app/app/aller-plus-loin/page.tsx');
  const coaching = p.slice(p.indexOf('{/* Le coaching, plus discret'));
  assert.match(coaching, /className=\{s\.photoTexte\}/);
  assert.match(coaching, /<TitreSection titre="Le coaching humain" \/>/);
  assert.match(coaching, /ton=\{ouvert \? 'contour' : 'vert'\}/, 'sans plan en vente, le seul bouton de la page est vert');
  assert.ok(!/object-cover|aspect-/.test(coaching), 'la photo n’est jamais recadrée');
  const plan = p.slice(p.indexOf('{/* Le plan, en tête'), p.indexOf('{/* Le coaching, plus discret'));
  assert.match(plan, /^\{\/\* Le plan, en tête et en grand\. \*\/\}\s*\{ouvert && \(/, 'la partie du plan reste fermée par planOuvert');
  assert.ok(!/rounded-xl|text-teal/.test(p), 'les noms des jetons');
});

test('« Demander le coaching » : une carte, sept blocs sauge, des pastilles, le sommaire dans la colonne de droite', () => {
  const f = lire('components/app/FormulaireCoaching.tsx');
  assert.equal(compter(f, /<Section n="\d\d"/g), 7);
  assert.match(f, /function Section\([^]*?<BlocSauge titre=\{`\$\{n\} · \$\{titre\}`\}/);
  assert.match(f, /<DeuxColonnes colonne=\{\(\s*<nav className=\{clsx\(s\.liste, 'max-lg:hidden'\)\}/, 'le sommaire, sur ordinateur seulement');
  assert.match(f, /className=\{large \? clsx\(s\.choixLong, valeur === c\.cle && s\.pris\) : s\.chip\}/);
  assert.match(f, /<form onSubmit=\{envoyer\} className=\{s\.carte\}>/);
  assert.ok(!/BOUTON|CHAMP|text-teal|rounded-xl|<Carte|<Surtitre/.test(f), 'plus de pièces d’avant la trame');
});

test('« Nouvel objectif » et la page introuvable : rien n’est posé sur le fond de la page', () => {
  const o = lire('app/app/objectif/nouveau/page.tsx');
  const aiguillage = o.slice(o.indexOf('function Aiguillage('), o.indexOf('async function demonstration('));
  assert.equal(compter(aiguillage, /<BlocSauge>/g), 2, 'l’objectif majeur, la course de préparation');
  assert.ok(aiguillage.indexOf('Je relis chaque objectif majeur') < aiguillage.indexOf('</Carte>'), 'la phrase du coach est dans la carte');
  assert.match(lire('app/app/not-found.tsx'), /<section className=\{s\.carte\}>\s*<Link href="\/app"/);
});

test('« Imprimer » : un bouton en contour dans les deux calculateurs', () => {
  const css = lire('public/app/peau-calculateur.css');
  const regle = css.slice(css.indexOf('body .imprimer {'), css.indexOf('}', css.indexOf('body .imprimer {')));
  assert.match(regle, /border: 1\.5px solid var\(--indigo\); .*background: transparent; color: var\(--indigo\)/);
  assert.ok(!css.includes('body .resultat > .imprimer {'));
});

test('le document de la trame dit la famille 2', () => {
  const d = lire('docs/TRAME_VISUELLE.md');
  assert.match(d, /\*\*La famille 2 \(03\/12\/2026\)\*\*/);
  for (const mot of ['DeuxColonnes', '.choixLong', '.caseMoment', '.saisieLongue']) assert.ok(d.includes(mot), mot);
});
