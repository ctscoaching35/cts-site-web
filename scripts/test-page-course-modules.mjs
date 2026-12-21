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

// ─── La course d'un plan (l'objectif d'un acheteur ou d'un coaché, une course de préparation), dans la même trame ───
const REPONSE = JSON.parse(lire('scripts/fixtures/course-libre-sans-trace.json'));
const duPlan = (f = {}) => M.modulesDuPlan({ mesure: '18 km · 540 m D+', temps: '2h15', trace: false, reponse: null, nutrition: null, completer: true, ...f });

test('la course d’un plan : sans le moteur, Parcours dit la distance et le D+ du plan, pas d’Effort, la Nutrition n’attend jamais', () => {
  const modules = duPlan();
  assert.deepEqual(modules.map((m) => m.cle), ['parcours', 'nutrition']);
  const [parcours, nutrition] = modules;
  assert.equal(parcours.fort, '18 km · 540 m D+', 'les mots du plan, aucun type calculé par l’app');
  assert.deepEqual([parcours.etat, parcours.pastille, parcours.manque?.[0]], ['partiel', 'trace à ajouter', 'Ajouter la trace GPX']);
  assert.equal(nutrition.etat, 'vide');
  assert.equal(duPlan({ temps: '' })[1].etat, 'vide', 'un plan a son temps visé : jamais de module grisé');
  assert.ok(!JSON.stringify(duPlan({ temps: '' })).includes('"-"'), 'le tiret de secours ne s’affiche nulle part');
});

test('la course d’un plan : avec le moteur, le type et l’effort qu’il a rendus ; la trace du plan et la stratégie gardée font « fait »', () => {
  const [parcours, effort, nutrition] = duPlan({ reponse: REPONSE, trace: true,
    nutrition: [{ nom: 'Glucides', valeur: '60 g', sous: 'par heure' }, { nom: 'Boisson', valeur: '500 mL', sous: 'par heure' }] });
  assert.equal(parcours.etat, 'complet');
  assert.ok(parcours.fort.endsWith(`${Math.round(REPONSE.course.densite_mkm)} m D+/km`));
  assert.equal(parcours.sous, 'Profil et pentes établis à partir de sa trace GPX.');
  assert.equal(effort.fort, `Sur le plat : ${REPONSE.effort_jour_j.plat.libelle}`);
  assert.deepEqual([nutrition.etat, nutrition.fort, nutrition.sous], ['complet', '60 g de glucides par heure', 'Boisson : 500 mL par heure']);
});

test('la course écrite par le coach se lit : sans trace, le Parcours d’un coaché n’a ni « à compléter » ni ligne « il manque »', () => {
  const [parcours] = duPlan({ completer: false });
  assert.deepEqual([parcours.etat, parcours.pastille, parcours.manque], ['neutre', undefined, undefined]);
  assert.equal(duPlan({ completer: false, trace: true })[0].etat, 'complet');
});

test('la page de la course d’un plan : les mêmes composants que l’app gratuite, pour l’acheteur, le coaché et le calendrier du coaché', () => {
  const dossier = lire('components/app/courses/DossierObjectif.tsx');
  // Les pièces de la trame sont importées, pas recopiées.
  for (const piece of ["import Modules, { type ModuleVu } from './Modules'", "import { TeteDeFiche } from './DossierCourse'", "import { EffortDuJourJ, TypeDeLaCourse } from './BlocsCourse'",
    "import { ANCRES, compteDesModules, modulesDuPlan } from '@/lib/app/modulesFiche'"]) assert.ok(dossier.includes(piece), piece);
  assert.ok(!dossier.includes('<Partie '), 'plus de l’ancienne mise en page en parties');
  // Rien du plan n'est remplacé par un calcul de l'app gratuite.
  assert.doesNotMatch(dossier, /classeDeLaDensite|densiteDe\(|modulesDeLaCourse|NutritionDeLaFiche|EffortDeLaFiche|ParcoursDeLaFiche/);
  // L'objectif et la course de préparation passent par la même page.
  const page = lire('app/app/plan/course/page.tsx');
  assert.match(page, /<PageDuPlan ctx=\{ctx\} fiche=\{ficheDePreparation\(fiche, course\)\}[^>]*completer=\{false\} demande=\{null\}/);
  assert.match(page, /<DossierObjectif ctx=\{ctx\}/);
  // Le calendrier d'un coaché : la fiche du plan sur la page de la course, bâtie par le serveur avec les mêmes pièces.
  const courses = lire('app/app/courses/page.tsx');
  assert.match(courses, /fichesDuPlan=\{await fichesDuCoaching\(ctx, d, saison\.courses\)\}/);
  assert.equal((courses.match(/<SaFicheDuPlan ctx=\{ctx\} fiche=\{fiche\} sansTrace=\{.{1,60}\} completer=\{false\}/g) ?? []).length, 2, 'l’objectif et les courses de préparation, en lecture');
  assert.match(courses, /<CoteDuPlan ctx=\{ctx\} fiche=\{fiche\} place=\{placeDeLObjectif\(ctx, d\)\} preparation \/>/);
  const calendrier = lire('components/app/saison/CalendrierSaison.tsx');
  assert.match(calendrier, /duPlan=\{ouverte\.fiche \? p\.fichesDuPlan\?\.\[ouverte\.fiche\] \?\? null : null\}/);
  // Une ancre de secours : sans module « Effort », #jour-j déplie la nutrition du jour J.
  assert.match(lire('components/app/courses/Modules.tsx'), /\?\? modules\.find\(\(x\) => x\.aussi\?\.includes\(h\)\)/);
  // Le calculateur ramène au module « Nutrition » de la fiche.
  assert.match(lire('app/app/calculateurs/[slug]/page.tsx'), /lien\('\/app\/plan\/course', ctx, garder === COURSE_OBJECTIF \? undefined : \{ course: garder \}\)\}#nutrition`/);
});

test('aucun texte de la page de la course d’un plan n’invite à écrire au coach', () => {
  for (const f of ['components/app/courses/DossierObjectif.tsx', 'lib/app/modulesFiche.ts', 'lib/app/fichesDuPlan.ts', 'components/app/courses/Modules.tsx']) {
    assert.doesNotMatch(lire(f), /écris[- ]\w+ à ton coach|contacte ton coach|échange avec ton coach|parles?-en à ton coach|demande à ton coach/i, f);
  }
});
