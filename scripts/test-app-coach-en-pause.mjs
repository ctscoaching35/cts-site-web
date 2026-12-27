// L'app coach pendant la pause du coaching (coach, 07/12/2026 : « tout voir en un coup d'œil ») : le menu réduit, un nom et son prochain objectif.
//   node --test scripts/test-app-coach-en-pause.mjs
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { prochainParAthlete } = await import('../lib/app/prochainObjectifPur.ts');
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('le prochain objectif de chacun : le plus proche à venir, d’où qu’il vienne ; rien de passé', () => {
  const p = prochainParAthlete([
    { athlete: 'a', nom: 'Trail des Collines', date: '2027-01-10' }, { athlete: 'a', nom: 'Semi de la Rade', date: '2027-03-14' },
    { athlete: 'a', nom: 'Course passée', date: '2026-11-01' }, { athlete: 'b', nom: 'Course passée', date: '2026-11-01' },
  ], '2026-12-07');
  assert.equal(p.get('a').nom, 'Trail des Collines');
  assert.equal(p.has('b'), false);
});

test('la liste : le nom et l’objectif seulement ; ni mot d’attente, ni « à la main », ni saison de fond', () => {
  const l = lire('components/app/ListeDesAthletes.tsx');
  assert.doesNotMatch(l, /aLaMain|Saison de fond|Rien à faire|un\.mot/);
  assert.match(lire('app/app/coach/page.tsx'), /\{pause && <ListeDesAthletes /);
});

test('le menu, en pause : « Mes athlètes » (et « Demandes », posé à part)', () => {
  assert.match(lire('components/app/CadreCoach.tsx'), /coachesEnPause\(\) \? liens\.filter\(\(\[cle\]\) => cle === 'athletes' \|\| cle === 'chiffres'\) : liens/);
});

test('« À voir » : la santé, les signaux, sa demande et ce qui empêche de le lire ; rien de ce que le moteur attend', async () => {
  const { lignesAVoir, noteAVoir } = await import('../lib/app/aVoirEnPause.ts');
  const p = (niveau, genre) => ({ type: 'point', point: { niveau, genre } });
  const vues = lignesAVoir([p('sante', 'hooper'), p('sante', 'mot'), p('bloque', 'demande'), p('bloque', 'semaine'), p('arrive', 'test'), { type: 'profil' }]);
  assert.deepEqual(vues.map((l) => l.point.genre), ['hooper', 'mot', 'demande']);
  assert.equal(noteAVoir(4, '2026-12-06').texte, 'semaine notée 4/10');
  assert.equal(noteAVoir(5, '2026-12-06'), null);
  assert.equal(noteAVoir(null, '2026-12-06'), null);
});

test('sa page, en pause : ni lancement, ni programmation, ni lecture du moteur', () => {
  const p = lire('app/app/coach/athlete/[id]/page.tsx');
  const bloc = lire('components/app/PageAthleteEnPause.tsx');
  assert.doesNotMatch(bloc, /LancerSaPreparation|Sa programmation/);
  // Ses informations pour le moteur sont données à la carte, repliée (la carte était vide sans elles, vu à l'aperçu le 07/12/2026).
  assert.match(p, /lecture: <Lignes lignes=\{\[\.\.\.lignesDuMoteur, \.\.\.lignesDeSaSemaine\(a\.profil\)\]\} \/>/);
  assert.match(bloc, /<PointsPourLui [\s\S]*<ObjectifsAVerifier [\s\S]*<CarteSavoir [\s\S]*<BlocNotes /);
  assert.match(p, /\{!pause && \(\s*<section[\s\S]{0,300}Sa programmation/);
});

test('sa semaine, à la suite : séances, jours, sortie longue, sans les données qui bougent ; sans réponse, « à remplir »', async () => {
  const { lignesDeSaSemaine } = await import('../lib/app/aVoirEnPause.ts');
  assert.deepEqual(lignesDeSaSemaine({ volume_hebdo_actuel: '4h30', sortie_longue_actuelle: '2h', freq_hebdo: '4', jours_disponibles: ['mardi', 'dimanche'], jour_sl: 'dimanche' }).map((l) => l.valeur), ['4', 'mardi, dimanche', 'dimanche']);
  assert.deepEqual(lignesDeSaSemaine(null).map((l) => l.valeur), [null, null, null]);
});

test('ses zones restent sur sa page, repliées sous la carte', () => {
  assert.match(readFileSync(new URL('../app/app/coach/athlete/[id]/page.tsx', import.meta.url), 'utf8'), /zones=\{zonesEtStyle\}/);
  assert.match(readFileSync(new URL('../components/app/PageAthleteEnPause.tsx', import.meta.url), 'utf8'), /Ses zones et son style de coureur/);
});

test('ce qui fait tourner le moteur est replié, comme les zones', () => {
  const p = readFileSync(new URL('../components/app/PageAthleteEnPause.tsx', import.meta.url), 'utf8');
  assert.match(p, /<Pli titre="Son profil" resume=\{resumes\.profil\}><CarteSavoir \{\.\.\.savoir\} sansTitre \/><\/Pli>/);
  assert.doesNotMatch(p, /<details[^>]*\bopen\b/);
});
