// La fiche qui se complète et les courses modifiables (demande du coach du 14/12/2026). Cas fictifs.
//   node --test scripts/test-fiche-modifiable.mjs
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
const { recalculerFiche, reperesOntChange, saisieDeLaFiche, memeParcours } = await import('../lib/app/ficheRecalcul.ts');
const { lireModification, rattacherAuCoaching, COURSE_VIDE } = await import('../lib/app/saison.ts');
const { sansSesObjectifs } = await import('../lib/app/coursesDeSonAppPur.ts');
const exemple = JSON.parse(readFileSync(new URL('../lib/app/exemples/course-demo.json', import.meta.url), 'utf8'));

const avecTrace = () => ({
  id: 'x', strategie: null, cree_le: '',
  entrees: { date_course: exemple.course.date, temps_cible: '5h30', trace: true },
  reponse: { ...exemple, course: { ...exemple.course, trace: true, trace_ignoree: false } },
});
// Un moteur de remplacement : il note ce qui part et rend une réponse sans trace.
const moteur = (recu) => async (_url, options) => {
  const demande = JSON.parse(typeof options.body === 'string' ? options.body : options.body.get('corps'));
  recu.push({ demande, gpx: typeof options.body !== 'string' });
  return Response.json({ ...exemple, pentes: null, secteurs: [],
    course: { ...exemple.course, trace: false, temps_cible: demande.temps_cible },
    profil: { troncons: null, points: null, sans_trace: 'Sans trace.' },
    determinants: { ...exemple.determinants, mecanique: null, sans_trace: 'Sans trace.' } });
};

test('changer le temps visé garde le profil établi par la trace', async () => {
  const d = avecTrace();
  const recu = [];
  const r = await recalculerFiche(d, { ...saisieDeLaFiche(d), temps: '6h00' }, null, null, moteur(recu));
  assert.equal(r.ok, true);
  assert.equal(r.reponse.course.temps_cible, '6h00');
  assert.deepEqual(r.reponse.profil, d.reponse.profil);
  assert.deepEqual(r.reponse.pentes, d.reponse.pentes);
  assert.equal(r.reponse.course.trace, true);
  assert.equal(r.entrees.trace, true);
});

test('changer la distance sans redonner la trace retire le profil', async () => {
  const d = avecTrace();
  const saisie = { ...saisieDeLaFiche(d), distance: '99' };
  assert.equal(memeParcours(d.reponse, saisie), false);
  const r = await recalculerFiche(d, saisie, null, null, moteur([]));
  assert.equal(r.reponse.profil.points, null);
  assert.equal(r.entrees.trace, false);
});

test('une trace remplacée fait foi : les anciennes mesures ne partent pas avec elle', async () => {
  const d = avecTrace();
  const recu = [];
  await recalculerFiche(d, saisieDeLaFiche(d), null, new Blob(['<gpx/>']), moteur(recu));
  assert.equal(recu[0].gpx, true);
  assert.equal(recu[0].demande.distance_km, undefined);
  assert.equal(recu[0].demande.dplus_m, undefined);
});

test('des repères nouveaux ou changés demandent un recalcul, leur absence ne touche à rien', () => {
  const d = avecTrace();
  assert.equal(reperesOntChange(d, { vc_ms: 4.1 }), true);
  assert.equal(reperesOntChange(d, null), false);
  const avec = { ...d, entrees: { ...d.entrees, reperes: { vc_ms: 4.1 } } };
  assert.equal(reperesOntChange(avec, { vc_ms: 4.1 }), false);
  assert.equal(reperesOntChange(avec, { vc_ms: 4.1, fc_seuil1: 145 }), true);
});

test('le nom et la date d’une course se changent ; un nom vide est refusé', () => {
  assert.deepEqual(lireModification({ nom: ' Trail du lac ', date: '2027-05-02' }).colonnes, { nom: 'Trail du lac', course_date: '2027-05-02' });
  assert.equal(lireModification({ nom: '  ' }).ok, false);
  assert.equal(lireModification({ date: '' }).ok, false);
});

test('une course du coaching porte l’inscription notée par la personne, sur une seule ligne', () => {
  const coach = { ...COURSE_VIDE, cle: 'c:objectif', source: 'coach', nom: 'Trail A', date: '2027-05-02', principale: true };
  const notee = { ...COURSE_VIDE, cle: 's:1', source: 'saisie', nom: 'trail a', date: '2027-05-02', principale: true, etat: 'dossard' };
  const r = rattacherAuCoaching([coach], [notee]);
  assert.equal(r.length, 1);
  assert.equal(r[0].etat, 'dossard');
  assert.equal(r[0].source, 'coach');
});

test('cette ligne n’est pas proposée au coach comme une nouvelle course', () => {
  const app = [{ nom: 'Trail A', date: '2027-05-02' }, { nom: 'Trail B', date: '2027-06-01' }];
  assert.deepEqual(sansSesObjectifs(app, [{ nom: 'Autre nom', date: '2027-05-02' }]).map((c) => c.nom), ['Trail B']);
});

test('la même date sous un autre nom : une seule course, avec ce que la personne en dit et sa propre fiche', () => {
  const coach = { ...COURSE_VIDE, cle: 'c:objectif', source: 'coach', nom: 'Trail des Crêtes', date: '2027-05-02', fiche: '/app/plan/course' };
  const sienne = { ...COURSE_VIDE, cle: 's:1', source: 'saisie', nom: 'Les Crêtes 42', date: '2027-05-02', etat: 'dossard', fiche: '/app/courses/x', nutrition: '/app/courses/x/nutrition' };
  const r = rattacherAuCoaching([coach], [sienne]);
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].nom, r[0].etat, r[0].fiche, r[0].nutrition], ['Trail des Crêtes', 'dossard', '/app/courses/x', '/app/courses/x/nutrition']);
});

test('sa fiche faite sans ligne au calendrier se range sur l’objectif, qui avait déjà celle du plan', () => {
  const coach = { ...COURSE_VIDE, cle: 'c:objectif', source: 'coach', nom: 'Trail A', date: '2027-05-02', fiche: '/app/plan/course' };
  const seule = { ...COURSE_VIDE, cle: 'd:x', source: 'dossier', nom: 'Trail A', date: '2027-05-02', fiche: '/app/courses/x', nutrition: '/app/courses/x/nutrition' };
  const r = rattacherAuCoaching([coach], [seule]);
  assert.equal(r.length, 1);
  assert.equal(r[0].fiche, '/app/courses/x');
});
