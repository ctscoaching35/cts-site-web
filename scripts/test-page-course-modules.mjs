// La page d'une course et les trois modules de sa fiche (maquette validée par le coach le 21/12/2026). Cas fictifs.
//   node --test scripts/test-page-course-modules.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
const RACINE = new URL('..', import.meta.url).pathname;
registerHooks({ resolve(sp, ctx, next) {
  if (sp.startsWith('@/')) return next(pathToFileURL(`${RACINE}${sp.slice(2)}.ts`).href, ctx);
  try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; }
} });
const M = await import('../lib/app/modulesFiche.ts');
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const exemple = JSON.parse(lire('lib/app/exemples/course-demo.json'));

const etats = (c) => Object.fromEntries(M.modulesDeLaCourse(c).map((m) => [m.cle, m.etat]));
const resume = { classe: 'montagne', densite: 36, temps: '3h15', trace: false, duree: '3h15', plat: 'Tempo', cote: 'Seuil 2 touché', descente: null, nutrition: null };

test('une course sans rien : Parcours et Effort sont vides et disent ce qu’ils attendent, Nutrition est grisée avec sa phrase', () => {
  const [parcours, effort, nutrition] = M.modulesDeLaCourse({ km: null, dplus: null, resume: null });
  assert.deepEqual([parcours.etat, effort.etat, nutrition.etat], ['vide', 'vide', 'grise']);
  assert.equal(parcours.fort, 'Donner la distance et le D+');
  assert.match(parcours.sous, /trace GPX/);
  assert.equal(effort.fort, 'Choisir ton temps visé');
  assert.equal(nutrition.fort, 'Préparer ta nutrition');
  assert.equal(nutrition.sous, 'Elle part de ton temps visé : choisis-le d’abord.');
  assert.deepEqual(M.compteDesModules([parcours, effort, nutrition]), { complete: false, texte: '0 sur 3' });
});

test('la distance et le D+ seuls : le Parcours a un début, calculé ici (aucune fiche du moteur sans temps visé), la trace manque', () => {
  const modules = M.modulesDeLaCourse({ km: 25, dplus: 900, resume: null });
  const [parcours, effort, nutrition] = modules;
  assert.equal(parcours.etat, 'partiel');
  assert.equal(parcours.fort, 'Raide · 36 m D+/km');
  assert.deepEqual(parcours.manque, ['Ajouter la trace GPX', 'Pour le profil et les pentes.']);
  assert.equal(effort.etat, 'vide');
  assert.equal(nutrition.etat, 'grise', 'toujours grisée : le temps visé manque');
  assert.equal(M.compteDesModules(modules).texte, '1 sur 3');
  // Une distance sans D+ ne dit rien du parcours : rien n'est supposé.
  assert.equal(etats({ km: 25, dplus: null, resume: null }).parcours, 'vide');
  assert.equal(etats({ km: 0, dplus: 300, resume: null }).parcours, 'vide');
});

test('le type de course d’après le D+ par km : les seuils du moteur (10, 30, 50)', () => {
  assert.deepEqual([0, 9.9, 10, 29.9, 30, 49.9, 50, 120].map(M.classeDeLaDensite),
    ['roulant', 'roulant', 'vallonne', 'vallonne', 'montagne', 'montagne', 'montagne_raide', 'montagne_raide']);
  assert.equal(M.densiteDe(25, 900), 36);
  assert.equal(M.densiteDe(null, 900), null);
});

test('avec un temps visé, la Nutrition se débloque ; avec une stratégie gardée et une trace, la fiche est complète', () => {
  assert.deepEqual(etats({ km: 25, dplus: 900, resume }), { parcours: 'partiel', effort: 'complet', nutrition: 'vide' });
  const cartes = [{ nom: 'Glucides', valeur: '00 g', sous: 'par heure' }, { nom: 'Boisson', valeur: '000 mL', sous: 'par heure' }];
  const complete = M.modulesDeLaCourse({ km: 25, dplus: 900, resume: { ...resume, trace: true, nutrition: cartes } });
  assert.deepEqual(complete.map((m) => m.etat), ['complet', 'complet', 'complet']);
  assert.equal(complete[2].fort, '00 g de glucides par heure');
  assert.equal(complete[1].fort, 'Sur le plat : Tempo');
  assert.deepEqual(M.compteDesModules(complete), { complete: true, texte: 'complète' });
  assert.equal(complete[0].manque, undefined);
});

test('le résumé d’une fiche lue : ses chiffres sont ceux du moteur, la trace seulement quand le profil est établi', () => {
  const dossier = { id: 'x', strategie: null, cree_le: '', entrees: { date_course: exemple.course.date, temps_cible: '5h30', trace: false },
    reponse: { ...exemple, course: { ...exemple.course, trace: false }, profil: { ...exemple.profil, points: null } } };
  const r = M.resumeDeLaFiche(dossier);
  assert.equal(r.densite, exemple.course.densite_mkm);
  assert.equal(r.temps, exemple.course.temps_cible);
  assert.equal(r.plat, exemple.effort_jour_j.plat.libelle);
  assert.equal(r.trace, false);
  assert.equal(r.nutrition, null);
});

test('les anciennes adresses : #jour-j et #nutrition déplient leur module, la fiche mène à la page de sa course', () => {
  assert.equal(M.moduleDeLAncre('#jour-j'), 'effort');
  assert.equal(M.moduleDeLAncre('#effort'), 'effort');
  assert.equal(M.moduleDeLAncre('#nutrition'), 'nutrition');
  assert.equal(M.moduleDeLAncre('#parcours'), 'parcours');
  assert.equal(M.moduleDeLAncre(''), null);
  assert.equal(M.moduleDeLAncre('#autre'), null);
  const id = '11111111-2222-3333-4444-555555555555';
  const courses = [{ cle: 's:a', fiche: null }, { cle: 's:b', fiche: `/app/courses/${id}` }];
  assert.equal(M.pageDeLaFiche(courses, id), '/app/courses?c=s%3Ab');
  assert.equal(M.pageDeLaFiche(courses, id, '/app/courses?compte=1'), '/app/courses?compte=1&c=s%3Ab');
  assert.equal(M.pageDeLaFiche(courses, 'autre'), null, 'un dossier sans course au calendrier garde sa page');
  assert.equal(M.avecAncre('/app/courses?c=s%3Ab', '#jour-j'), '/app/courses?c=s%3Ab#jour-j');
  assert.equal(M.avecAncre('/app/courses?c=s%3Ab', '#nutrition'), '/app/courses?c=s%3Ab#nutrition');
  assert.equal(M.avecAncre('/app/courses?c=s%3Ab', '#inconnue'), '/app/courses?c=s%3Ab');
  assert.equal(M.idDeLaFiche(`/app/courses/${id}`), id);
  assert.equal(M.idDeLaFiche('/app/plan/course'), null, 'la fiche d’un plan garde sa page');
  // La page de la fiche renvoie le compte gratuit vers le calendrier, le navigateur garde l'ancre ; les modules gardent les mêmes ancres.
  const page = lire('app/app/courses/[id]/page.tsx');
  assert.match(page, /if \(vers\) return <VersLaCourse adresse=\{vers\} \/>/);
  assert.match(lire('components/app/courses/VersLaCourse.tsx'), /window\.location\.replace\(avecAncre\(adresse, window\.location\.hash\)\)/);
  assert.deepEqual(M.ANCRES, { parcours: 'parcours', effort: 'jour-j', nutrition: 'nutrition' });
  assert.match(lire('app/app/courses/[id]/nutrition/page.tsx'), /\/app\/courses\/\$\{id\}#nutrition/);
});

test('un module grisé ne se clique pas ; un module vide se clique en entier ; plusieurs modules restent ouverts', () => {
  const m = lire('components/app/courses/Modules.tsx');
  assert.match(m, /aria-disabled=\{grise \|\| undefined\} onClick=\{grise \? undefined : \(\) => basculer\(m\.cle\)\}/);
  assert.match(m, /\{!grise && <div id=\{`detail-\$\{m\.ancre\}`\}/);
  assert.match(m, /useState<string\[\]>\(ouverts\)/);
  assert.match(m, /window\.addEventListener\('hashchange', viser\)/);
});

test('compléter la fiche sur place : une seule source pour la distance et le D+, les alertes gardées, pas de champ « Site de la course »', () => {
  const f = lire('components/app/courses/CompleterFiche.tsx');
  // Sans fiche, la distance et le D+ vont au calendrier ; avec une fiche, elle est recalculée (le calendrier la suit).
  assert.match(f, /const refus = mesure \? await garderMesure\(distance, dplus\) : null/);
  assert.match(f, /await recalculerFiche\(dossier, saisie, reperes, fichier\)/);
  assert.match(f, /redonne ta trace GPX, sinon le profil sera retiré/);
  assert.match(f, /Ton temps visé change : pense à revoir ta stratégie de nutrition/);
  assert.match(f, /Donne d’abord la distance et le D\+ de ta course, ou sa trace GPX/);
  const p = lire('components/app/saison/CalendrierSaison.tsx');
  const page = p.slice(p.indexOf('function PageCourse('), p.indexOf('function Champ('));
  assert.ok(!page.includes('Site de la course'));
  assert.match(page, /Sa distance et son D\+ se donnent dans « Parcours »/);
  // La nutrition reste sa page à part : le module y mène.
  assert.match(page, /<NutritionDeLaFiche dossier=\{dossier\} nutritionHref=\{c\.nutrition\}/);
  // Aucun chiffre de la maquette dans le code.
  for (const fichier of [f, page, lire('lib/app/modulesFiche.ts'), lire('components/app/courses/Modules.tsx')]) {
    assert.doesNotMatch(fichier, /Trail des Essais|3 h 15|60 g|500 ml|300 mg|traildesessais/);
  }
});

test('lire une fiche pour la déplier : celle du compte seulement, jamais en mode « coupe »', () => {
  const a = lire('lib/app/actionsCourses.ts');
  const f = a.slice(a.indexOf('export async function lireDossier('), a.indexOf('export async function enregistrerDossier('));
  assert.match(f, /acces\.mode === 'coupe' \|\| !acces\.compteId \|\| !UUID\.test\(String\(id\)\)\) return null/);
  assert.match(f, /dossierDuCompte\(acces\.compteId, id\)/);
  assert.match(f, /!supabaseConfigure\(\) && demonstrationOuverte\(\)/);
});
