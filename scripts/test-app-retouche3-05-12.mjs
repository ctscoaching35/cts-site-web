#!/usr/bin/env node
/**
 * La retouche 3 de l'app gratuite demandée par le coach le 05/12/2026, « donner envie » : tant que la personne n'a pas fait la chose,
 * elle voit ce que ça donne sur un coureur inventé, marqué « Exemple » ; son vrai rendu le remplace ensuite.
 *   1. l'accueil : les quatre portes seules (revu le 05/12 : les exemples vivent sur leurs pages, pas sur l'accueil).
 *   2. le profil : avant le premier test, les zones du coureur exemple, affichées comme les vraies ; les siennes ensuite.
 *   3. le calendrier : vide, les mois qui viennent prêts à remplir, et la saison de l'exemple dessinée avec les vraies lignes.
 *   4. la fiche de course : sous le formulaire, la trame de la fiche, chaque rubrique disant ce qui la remplit.
 * Lecture des sources et calculs de l'app, sans réseau.
 *
 *   node --test scripts/test-app-retouche3-05-12.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url);
const lire = (f) => readFileSync(new URL(f, RACINE), 'utf8');
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) return nextResolve(new URL(`${specifier.slice(2)}.ts`, RACINE).href, context);
    if (specifier.startsWith('.') && !/\.(ts|json|mjs|js)$/.test(specifier)) return nextResolve(`${specifier}.ts`, context);
    return nextResolve(specifier, context);
  },
});
const exemple = await import(new URL('lib/app/coureurExemple.ts', RACINE).href);
const zones = await import(new URL('lib/app/zones.ts', RACINE).href);

// Aucun mot des plans dans ce que l'exemple fait lire (rien des plans avant le lancement).
const MOTS_DES_PLANS = /\bplans?\b|€|\bprix\b|\bachat|\bachet|\bpaiement|\bpayer/i;
const css = lire('components/app/habillage/habillage.module.css');

test('l’exemple : ses repères sortent des calculs de l’app, pas de chiffres écrits à la main', () => {
  const source = lire('lib/app/coureurExemple.ts');
  assert.match(source, /calculer\(SAISIE_EXEMPLE, ''\)/);
  const p = exemple.profilExemple();
  assert.equal(zones.kmh(p.vc_ms), '13,0', 'une vitesse critique de 13 km/h');
  assert.equal(p.fc_seuil1, 150);
  assert.equal(p.fc_seuil2, 170);
  assert.ok(zones.profilCoureur(p), 'son style de coureur se calcule');
  assert.doesNotMatch(lire('components/app/Exemples.tsx'), /\d{3} à \d{3}|\d:\d\d/, 'aucune FC ni allure écrite dans le rendu');
});

test('l’exemple : sa course fait 18 km et 540 m de dénivelé, son mois porte deux courses un dimanche', () => {
  const pts = exemple.profilDeCourseExemple();
  assert.equal(pts.km.at(-1), exemple.COURSE_EXEMPLE.km);
  const dplus = pts.altitude_m.reduce((a, alt, i) => a + Math.max(0, i ? alt - pts.altitude_m[i - 1] : 0), 0);
  assert.equal(Math.round(dplus), exemple.COURSE_EXEMPLE.dplus);
  assert.equal(pts.altitude_m.at(-1), pts.altitude_m[0], 'une boucle : autant de descente que de montée');
  assert.equal(pts.plages.at(-1)[1], pts.km.length - 1);
  const pentes = exemple.pentesExemple();
  assert.equal(pentes.length, 5);
  assert.equal(Math.round(pentes.reduce((a, x) => a + x[2], 0)), 100, 'la répartition des pentes couvre toute la distance');
  for (const [jour, titre] of [['2026-12-05', 'janvier 2027'], ['2027-01-31', 'février 2027'], ['2027-06-15', 'juillet 2027']]) {
    const m = exemple.moisExemple(jour);
    assert.equal(m.titre, titre, 'le mois qui vient');
    for (const c of [m.preparation, m.objectif]) assert.equal(m.cases.indexOf(c.jour) % 7, 6, 'un dimanche, dans le mois');
    assert.ok(m.preparation.jour < m.objectif.jour);
  }
});

test('l’exemple : toujours marqué « Exemple », sans mot des plans, dans les jetons de la trame', () => {
  const rendus = lire('components/app/Exemples.tsx');
  assert.match(rendus, /export function MarqueExemple\(\) \{\n  return <span className=\{s\.jm\}>Exemple<\/span>;/);
  assert.doesNotMatch(rendus, MOTS_DES_PLANS);
  assert.doesNotMatch(lire('lib/app/coureurExemple.ts').replace(/^\s*(\/\/|\*|\/\*).*$/gm, ''), MOTS_DES_PLANS);
  const lignes = css.split('\n').filter((l) => /^\.ex[A-Z]|^\.exemples\b/.test(l));
  assert.ok(lignes.length > 10, 'les styles de l’exemple');
  for (const l of lignes) assert.doesNotMatch(l, /#[0-9a-f]{3,6}\b|rgba?\(/i, `que des jetons : ${l.slice(0, 40)}`);
});

test('étape 1 (revue le 05/12 : « la première page doit être concise ») : l’accueil garde ses quatre portes, sans exemples', () => {
  const accueil = lire('components/app/AccueilGratuit.tsx');
  assert.doesNotMatch(accueil, /Ce que tu obtiens|<MarqueExemple|<ZonesExemple|<MoisExemple|<CourseExemple/, 'les exemples vivent sur leurs pages');
  assert.equal(accueil.split('<CarteCouleur ').length - 1, 4);
  assert.match(accueil, /<TitreSection titre="Dans la bibliothèque" \/>/);
  assert.match(accueil, /<PlaceFixe planOuvert=\{planOuvert\} coachs prixDes=\{prixDes\} \/>/);
  assert.doesNotMatch(accueil, MOTS_DES_PLANS);
});

test('le fond : les courbes de niveau, sans les ronds (coach, 05/12/2026)', () => {
  assert.doesNotMatch(css, /ellipse/);
});

test('étape 2 : le profil sans test montre les zones de l’exemple, marquées ; avec un test, les siennes', () => {
  const profil = lire('components/app/ProfilGratuit.tsx');
  const [sansTest, avecTest] = profil.slice(profil.indexOf('{!c ? ('), profil.indexOf('{c && !apres && <AllerPlusLoin')).split(') : (');
  assert.match(sansTest, /<Zones profil=\{profilExemple\(\)\} exemple \/>/, 'sans test : l’exemple');
  assert.doesNotMatch(avecTest, /exemple|Exemple/, 'avec un test : plus d’exemple');
  assert.match(avecTest, /<Zones profil=\{profil!\} \/>/, 'avec un test : ses zones');
  // « c » vaut dès qu'un test a une valeur : le calcul réussit avec un seul test.
  assert.match(profil, /const c = calcul && calcul\.ok \? calcul : null;/);
  const zonesTsx = lire('components/app/habillage/Zones.tsx');
  assert.match(zonesTsx, /\{exemple \? <span className=\{s\.jm\}>Exemple<\/span> : <span className=\{s\.mq\}>tirées de tes tests<\/span>\}/);
  assert.match(zonesTsx, /Voici celles d’un coureur inventé : une vitesse critique de \{kmh\(profil\.vc_ms\)\} km\/h, \{profil\.fc_seuil1\} bpm au seuil 1, \{profil\.fc_seuil2\} bpm au seuil 2\./);
  // Un coaché (06/12/2026) : « Ton profil de traileur » vient juste après ses zones. Depuis le 21/12/2026, la trame est commune : ses zones
  // s'ouvrent sur les mêmes séances types que pour tout le monde (plus de `sansSeances`).
  assert.ok(!zonesTsx.includes('sansSeances') && !profil.includes('sansSeances'));
  assert.match(zonesTsx, /Les tiennes prennent leur place dès ton premier test\./);
  assert.doesNotMatch(zonesTsx, MOTS_DES_PLANS);
});

test('étape 3 : le calendrier vide est prêt à remplir, avec la saison de l’exemple ; rempli, plus d’exemple', () => {
  const cal = lire('components/app/saison/CalendrierSaison.tsx');
  assert.match(cal, /const vide = !coache && courses\.length === 0;/, 'vide : un compte gratuit sans aucune course');
  assert.match(cal, /\{vide && <SaisonExemple jour=\{jour\} \/>\}/, 'l’exemple ne se montre que vide');
  assert.match(cal, /disponible && \(vide \? moisQuiViennent\(jour\)\.map\(/, 'les mois qui viennent, chacun avec sa case');
  assert.match(cal, /const moisQuiViennent = \(jour: string\) => \[0, 1, 2\]\.map\(/);
  const ex = cal.slice(cal.indexOf('export function SaisonExemple'), cal.indexOf('// ─── Une course sur le fil'));
  assert.match(ex, /titre = 'Ce que ça donne'/);
  assert.match(ex, /<TitreSection titre=\{titre\} droite=\{<span className=\{s\.jm\}>Exemple<\/span>\} \/>/);
  assert.doesNotMatch(ex, /s\.ex[A-Z]/, 'les lignes du calendrier, sans style à elles');
  assert.match(cal, /<div className=\{s\.sousFil\}>\s*\{vide && <SaisonExemple jour=\{jour\} \/>\}/, 'sous le fil sur téléphone, dans la colonne sur ordinateur');
  assert.match(ex, /<div className=\{s\.fil\} aria-hidden="true" inert>/, 'rien de cliquable dans l’exemple');
  assert.match(ex, /<Ligne key=\{c\.cle\} c=\{c\}/, 'les vraies lignes du fil');
  assert.match(ex, /moisExemple\(jour\)/);
  assert.doesNotMatch(ex, MOTS_DES_PLANS);
  assert.match(exemple.moisExemple('2026-12-05').mois, /^2027-01$/);
  // Le visiteur, qui n'a pas encore de calendrier, voit le même exemple sous l'invitation à créer son compte.
  const page = lire('app/app/courses/page.tsx');
  // Revu le 05/12 avec le coach (« pro, épuré, attractif ») : deux blocs, trois lignes, une image « Exemple », un bouton ;
  // le compte se demande en ajoutant sa première course (la connexion revient sur l'ajout), le coaching en dernier.
  assert.match(page, /<BlocCalendrier jour=\{jour\} \/>\s*<ListeVisiteur planOuvert=\{await planOuvert\(\)\} prixDes=\{await prixLePlusBas\(\)\} \/>/);
  const presentation = lire('components/app/courses/PresentationCourses.tsx');
  assert.equal(presentation.split('<Apport ').length - 1, 7, 'trois lignes pour le calendrier, quatre pour la fiche');
  assert.equal(presentation.split('<MarqueExemple />').length - 1, 1, 'une image « Exemple » pour le calendrier, pas pour la fiche');
  assert.match(presentation, /titre="Les déterminants de la réussite"/);
  assert.match(presentation, /AJOUT_AVEC_COMPTE = `\/app\/me-connecter\?suite=\$\{encodeURIComponent\('\/app\/courses\?ajout=1'\)\}`/);
  assert.doesNotMatch(presentation.replace(/^\s*(\*|\/\/).*$/gm, ''), /rappel/i, 'rien d’annoncé qui n’existe pas');
  assert.doesNotMatch(presentation, MOTS_DES_PLANS);
  assert.match(lire('app/app/me-connecter/page.tsx'), /const SUITES = \['\/app\/coaching', '\/app\/courses\?ajout=1'\];/);
  const visiteur = lire('components/app/courses/Visiteur.tsx');
  assert.match(visiteur, /dossier === null \? <BlocFiche \/> : null\}\s*<EncartCompte \/>/);
  // Des exemples plus parlants (coach, 05/12/2026) : trois courses sur trois mois, une mini fiche à trois repères, le compte à part.
  assert.match(presentation, /<SaisonApercu jour=\{jour\} \/>/);
  assert.match(cal, /etat: 'ouvertes' \},\s*\{[^}]*etat: 'attente' \},\s*\{[^]*?principale: true, etat: 'dossard'/);
  assert.match(presentation, /<h3>Garde tout, partout<\/h3>/);
  assert.match(presentation, /<Ic p="cadenas" \/>/);
  assert.match(visiteur, /<AllerPlusLoin planOuvert=\{planOuvert\} prixDes=\{prixDes\} \/>/);
});

test('étape 4 : « Une nouvelle course » montre la trame de la fiche, chaque rubrique cochée dès que sa valeur est entrée', () => {
  const f = lire('components/app/courses/FormulaireCourse.tsx');
  const trame = f.slice(f.indexOf('<TitreSection titre="Ce que ta fiche contient" />'), f.indexOf('// Une rubrique de la trame'));
  for (const [no, [titre, prete]] of [
    ['Le profil de la course et ses pentes', 'Boolean(fichier)'],
    ['Le type de ta course', 'Boolean(fichier) || Boolean(saisie.distance.trim() && saisie.dplus.trim())'],
    ['Ton effort le jour J', 'Boolean(saisie.temps.trim())'],
    ['Tes FC et tes allures', 'Boolean(reperes)'],
    ['Ta nutrition en course', 'false'],
  ].entries()) assert.ok(trame.includes(`<Rubrique no={${no + 1}} prete={${prete}} titre="${titre}"`), titre);
  for (const entree of ['Avec sa trace GPX', 'sa distance et son D+', 'Avec ton temps visé', 'Avec tes tests', 'avec son calculateur'])
    assert.ok(trame.includes(entree), `ce qu’il faut entrer : ${entree}`);
  assert.match(trame, /<BlocSauge titre="Le profil d’une course" droite=\{<MarqueExemple \/>\}><CourseExemple \/><\/BlocSauge>/);
  assert.doesNotMatch(trame, MOTS_DES_PLANS);
  assert.match(f, /<span className=\{s\.rondP\}>\{prete \? <Ic p="coche" taille="m" \/> : no\}<\/span>/, 'le numéro, puis la coche');
  assert.ok(!f.includes('s.vide'), 'pas de cercle ambre en pointillé (famille 1)');
  // La trame ne se montre que sur la page d'une nouvelle course, pas dans le formulaire posé sur la page d'une course du calendrier.
  assert.ok(f.indexOf('if (depart) {') < f.indexOf('Ce que ta fiche contient'));
  assert.equal(f.split('Ce que ta fiche contient').length - 1, 1);
});
