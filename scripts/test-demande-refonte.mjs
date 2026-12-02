#!/usr/bin/env node
/**
 * LA DEMANDE DE COACHING REFONDUE (décision du coach du 02/12/2026) : ses questions reflètent ce que le moteur attend, plus un bloc « Avant l'appel » ; à l'acceptation, ses
 * réponses arrivent dans le profil du dossier (tracé « demande »). Des cas FICTIFS, sans réseau ni base :
 *  la lecture et le contrôle de la nouvelle demande, l'ancienne lue sans erreur, les durées lues comme au plan, la reprise dans le dossier, un enregistrement du profil
 *  qui ne perd rien, « À compléter », la carte « Avant l'appel », et ce qui ne part PAS au moteur.
 *
 *   node --test scripts/test-demande-refonte.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
// Les modules qui parlent à la base ou à Next sont remplacés par le monde fictif des tests (aucun réseau, aucune base).
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-app-gratuite.mjs`).href;
const REMPLACES = ['/lib/app/contexte.ts', '/lib/app/demandes.ts', '/lib/app/demonstrationPorte.ts', '/lib/app/nolio.ts', '/lib/app/supabase.ts'];
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/^(next\/(headers|navigation|cache)|react)$/.test(specifier)) return { url: MONDE, shortCircuit: true };
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    let r;
    try {
      r = nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) r = nextResolve(`${specifier}.ts`, context);
      else throw e;
    }
    return REMPLACES.some((f) => r.url.endsWith(f)) ? { url: MONDE, shortCircuit: true } : r;
  },
});
const regles = await import(`${RACINE}lib/app/coachingRegles.ts`);
const plan = await import(`${RACINE}lib/plan.ts`);
const criteres = await import(`${RACINE}lib/criteres.ts`);
const trail = await import(`${RACINE}lib/app/pointsTrail.ts`);
const { profilDepuisLaDemande, courseDeLaDemande } = await import(`${RACINE}lib/app/demandePreremplie.ts`);
const avant = await import(`${RACINE}lib/app/avantAppel.ts`);
const { lireProfil, profilPourLeQuestionnaire } = await import(`${RACINE}lib/app/profilEntrainement.ts`);
const { blocAvantAppel, blocPeuChange, champsManquants } = await import(`${RACINE}lib/app/identiteAthlete.ts`);
const lire = (chemin) => readFileSync(`${RACINE}${chemin}`, 'utf8');

const OPTIONS = { experienceConnue: null, anneeCourante: 2026 };
// Une demande fictive, telle que le navigateur l'envoie.
const ENVOI = (extra = {}) => ({
  nom: 'Camille Exemple', naissance: '1988', ville: 'Rennes', course_depuis: '3_5', experience_trail: 'intermediaire', courses_marquantes: 'Trail de 42 km',
  objectif_court: 'Le Trail des Crêtes, le 24 janvier 2027', objectif_moyen: 'Un trail de 60 km', objectif_long: '', attentes: 'Un cadre.',
  seances: '4', volume_hebdo_actuel: '5h30', sortie_longue_actuelle: '2 h 30',
  telephone: '06 12 34 56 78', moments: ['lun_soir'], consentement_sante: false, sante: '', ...extra,
});
const demande = (extra, options = OPTIONS) => regles.lireDemande(ENVOI(extra), options);
// Ce que posait la demande d'AVANT le 02/12/2026 (côte, tapis, critères, points trail, glucides, chrono, D−) : un navigateur d'avant, ou une ancienne ligne de la base.
const RETIRES = {
  terrain: ['tapis'], cote_min: '12', critere_intensite: 'regulier', critere_denivele: 'parfois',
  trail_montees: 'fort', trail_descentes: 'faible', trail_technique: 'neutre', trail_fin: 'faible', glucides_cible: '60',
};
const OBJECTIF_RETIRE = { kind: 'libre', nom: 'Trail des Crêtes', date: '2027-01-24', distance_km: '42', dplus_m: '1800', dmoins_m: '1750', temps_cible: '6h30' };
// Une demande ENREGISTRÉE avant le 02/12/2026 qui contient ces champs (ce que la base garde ; lireDemande ne la relit pas).
const ENREGISTREE_AVANT = () => ({
  ...(({ objectif_court, ...reste }) => reste)(regles.lireDemande(ENVOI(), OPTIONS).demande.reponses), ...RETIRES, cote_min: '12',
  objectif: { kind: 'libre', nom: 'Trail des Crêtes', date: '2027-01-24', distance_km: 42, dplus_m: 1800, dmoins_m: 1750, temps_cible: '6h30' },
});
const sansCle = (cle) => { const e = ENVOI(); delete e[cle]; return regles.lireDemande(e, OPTIONS); };

// ─── La nouvelle demande : lecture et contrôle ────────────────────────────────────────────────────────────────────────────
test('une nouvelle demande est lue : durées, trois objectifs en texte, et rien des champs retirés le 02/12', () => {
  const r = demande();
  assert.ok(r.ok, r.message);
  const d = r.demande.reponses;
  assert.equal(d.volume_hebdo_actuel, '5h30');
  assert.equal(d.sortie_longue_actuelle, '2 h 30');
  assert.equal(d.objectif_court, 'Le Trail des Crêtes, le 24 janvier 2027');
  assert.ok(!('objectif' in d), 'plus d\'objectif structuré pour une nouvelle demande');
  assert.equal(d.objectif_moyen, 'Un trail de 60 km');
  assert.equal(d.objectif_long, '');
  // Rien des questions retirées, ni d'avant (heures, longue, ...) ni du 02/12 (terrain, côte, critères, points trail, glucides).
  for (const k of ['heures', 'longue', 'dplus_pres', 'montagne', 'vise', 'vise_autre', 'mot', 'terrain', 'cote_min', 'critere_intensite', 'critere_denivele', 'glucides_cible', ...trail.POINTS_TRAIL.map((p) => p.champ)]) assert.ok(!(k in d), k);
});

test('les champs retirés ne sont plus exigés, et un navigateur qui les enverrait encore n’en fait rien : ni refus, ni écriture', () => {
  assert.ok(demande().ok, 'sans aucun de ces champs, la demande est valide');
  const r = demande({ ...RETIRES, critere_intensite: 'toujours', cote_min: 'douze', glucides_cible: 'beaucoup', objectif: { ...OBJECTIF_RETIRE, temps_cible: 'vite', dmoins_m: 'beaucoup' } });
  assert.ok(r.ok, r.message);
  const d = r.demande.reponses;
  for (const k of ['terrain', 'cote_min', 'critere_intensite', 'critere_denivele', 'glucides_cible', ...trail.POINTS_TRAIL.map((p) => p.champ)]) assert.ok(!(k in d), k);
  assert.ok(!('objectif' in d), 'un objectif structuré envoyé par un navigateur d\'avant est ignoré');
  // Les textes des questions restent (carte d'identité, lecture d'une ancienne demande) ; ceux du plan ne sont pas recopiés.
  assert.deepEqual(regles.QUESTIONS_COACHING.entrainement.criteres.map((q) => [q.champ, q.question]), criteres.CRITERES.map((q) => [q.champ, q.question]));
  assert.deepEqual(criteres.REPONSES_CRITERE.map((r) => r.valeur), ['jamais', 'parfois', 'regulier']);
});

test('le court terme est obligatoire, le moyen et le long sont facultatifs ; chacun tient en 300 signes', () => {
  const r = demande({ objectif_moyen: '', objectif_long: '' });
  assert.ok(r.ok, r.message);
  for (const vide of ['', '   ', undefined]) {
    const x = demande({ objectif_court: vide });
    assert.ok(!x.ok && /objectif à court terme/.test(x.message), String(vide));
  }
  assert.equal(demande({ objectif_court: 'c'.repeat(500) }).demande.reponses.objectif_court.length, 300);
  const l = demande({ objectif_moyen: 'a'.repeat(500), objectif_long: 'b'.repeat(301) });
  assert.equal(l.demande.reponses.objectif_moyen.length, 300);
  assert.equal(l.demande.reponses.objectif_long.length, 300);
  assert.deepEqual(trail.POINTS_TRAIL.map((p) => p.champ), ['trail_montees', 'trail_descentes', 'trail_technique', 'trail_fin']);
});

test('les durées se lisent comme au plan (lireTemps), plancher de 45 min pour la sortie longue', () => {
  for (const brut of ['4h', '4h30', '4 h 30', '4:30', '90min', '90 min', '1,5', '2h', '45min']) {
    assert.ok(plan.lireTemps(brut) > 0, brut);
    assert.ok(demande({ volume_hebdo_actuel: brut, sortie_longue_actuelle: brut === '45min' || plan.lireTemps(brut) >= 0.75 ? brut : '1h' }).ok, brut);
  }
  for (const brut of ['beaucoup', '', '4h70', 'h', '0h']) {
    assert.ok(plan.lireTemps(brut) === null || !(plan.lireTemps(brut) > 0), brut);
    assert.equal(demande({ volume_hebdo_actuel: brut }).ok, false, `volume « ${brut} »`);
    assert.equal(demande({ sortie_longue_actuelle: brut }).ok, false, `sortie « ${brut} »`);
  }
  assert.ok(demande({ sortie_longue_actuelle: '44min' }).ok, 'sous 45 min : ni refus ni avertissement');
  assert.ok(demande({ sortie_longue_actuelle: '45min' }).ok);
  assert.ok(demande({ sortie_longue_actuelle: '0h45' }).ok);
  // Les mêmes questions que le plan (rien n'est réécrit).
  assert.equal(regles.QUESTIONS_COACHING.semaine.volume, plan.textes.charge.volume);
  assert.equal(regles.QUESTIONS_COACHING.semaine.longue, plan.textes.charge.sortieLongue);
  assert.equal(sansCle('volume_hebdo_actuel').ok, false);
  assert.equal(sansCle('sortie_longue_actuelle').ok, false);
});

test('ce qui est retiré de la demande : plus posé, plus dans les textes', () => {
  const f = lire('components/app/FormulaireCoaching.tsx');
  for (const mot of ['montagne', 'dplus_pres', 'vise', 'Q.appel.mot', 'Q.terrain', 'v.heures', 'v.longue', 'cote_min', 'critere_', 'ChoixPointsTrail', 'glucides', 'dmoins', 'temps_cible', 'chrono']) assert.ok(!f.includes(mot), mot);
  const q = regles.QUESTIONS_COACHING;
  assert.deepEqual(q.terrain.presChoix.map((c) => c.cle), ['tapis'], 'le titre du tapis reste pour lire une ancienne demande');
  assert.equal(q.terrain.presChoix[0].titre, 'Tapis de course avec pente');
  assert.ok(!('mot' in q.appel) && !('montagne' in q.terrain) && !('vise' in q.objectif));
});

test('l’ordre du formulaire (02/12) : qui tu es, expérience, semaine, objectifs, attentes, santé, appel', () => {
  const q = regles.QUESTIONS_COACHING;
  const f = lire('components/app/FormulaireCoaching.tsx');
  const titres = [...f.matchAll(/<Section n="(\d\d)" titre=\{([^}]+)\}/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(titres, [['01', 'Q.sections.qui'], ['02', 'Q.sections.experience'], ['03', 'Q.semaine.titre'], ['04', 'Q.objectif.titre'],
    ['05', 'Q.sections.attentes'], ['06', 'Q.sante.titre'], ['07', 'Q.appel.titre']]);
  assert.deepEqual([q.sections.qui, q.sections.experience, q.semaine.titre, q.objectif.titre, q.sections.attentes, q.sante.titre, q.appel.titre],
    ['Qui tu es', 'Ton expérience', 'Ta semaine', 'Tes objectifs', 'Ce que tu attends du coaching', 'Ta santé', 'Pour l’appel']);
  const place = (id) => f.indexOf(`id="${id}"`);
  const ordre = ['nom', 'naissance', 'ville', 'marquantes', 'volume', 'sortie', 'court', 'moyen', 'long', 'attentes', 'telephone'].map(place);
  assert.ok(ordre.every((n, i) => n > 0 && (i === 0 || n > ordre[i - 1])), 'champs dans l’ordre');
});

test('les textes : voix « je », aucune mention de l’IA, aucune invitation d’acheteur à échanger avec le coach', () => {
  const tout = JSON.stringify(regles.QUESTIONS_COACHING);
  assert.doesNotMatch(tout, /\bIA\b|intelligence artificielle|algorithme/i);
  assert.match(regles.QUESTIONS_COACHING.avantAppel.intro, /pour moi/);
});

// ─── Une demande d'avant : lue sans erreur ─────────────────────────────────────────────────────────────────────────────────
const ANCIENNE = {
  nom: 'Ancien Test', naissance: 1985, ville: 'Nantes', course_depuis: '1_3', experience_trail: 'debutant', courses_marquantes: '', seances: '3', heures: 5.5, longue: '22 km, 900 m D+',
  terrain: ['route', 'chemins', 'tapis'], dplus_pres: '300 m', montagne: 'quelques_we', cote_min: '8', objectif: { kind: 'aucune' }, vise: 'chrono', vise_autre: '',
  jours: ['mar', 'jeu', 'sam'], temps_seance: '45_60', jour_sl: 'sam', montre: 'gps_fc', nolio: 'oui', attentes: 'Un cadre.', mot: 'Bonjour',
};
test('une ancienne demande : lue sans erreur, ses anciennes réponses gardent leur titre, aucune donnée supprimée', () => {
  const lue = regles.reponsesSures(structuredClone(ANCIENNE));
  assert.deepEqual(lue, ANCIENNE, 'rien n’est retiré ni migré à la lecture');
  assert.equal(regles.enClair.montagne('quelques_we'), 'Quelques week-ends par an');
  assert.equal(regles.enClair.vise('chrono'), 'Un chrono');
  assert.equal(regles.enClair.terrain('route'), 'Route ou plat');
  assert.equal(regles.enClair.terrain('escaliers'), 'Escaliers');
  assert.equal(regles.enClair.terrain('tapis', '2026-12-01T10:00:00Z'), 'Tapis de course');
  assert.equal(regles.enClair.depuis('1_3'), '1 à 3 ans');
  assert.equal(regles.objectifEnClair({ kind: 'aucune' }), 'Pas encore de course');
  const lu = lire('components/app/DemandeLue.tsx');
  for (const ancien of ['r.vise', 'r.heures', 'r.longue', 'r.dplus_pres', 'r.montagne', 'r.mot']) assert.ok(lu.includes(ancien), `l’affichage du coach lit encore ${ancien}`);
  assert.ok(lu.includes('r.volume_hebdo_actuel') && lu.includes('r.sortie_longue_actuelle'));
  // Le formulaire rouvert sur une ancienne demande ne plante pas : les nouvelles valeurs sont vides (lecture seule du code : `?? ''`).
  assert.match(lire('components/app/FormulaireCoaching.tsx'), /volume: d\?\.volume_hebdo_actuel \?\? ''/);
});

test('une ancienne demande acceptée : le dossier reprend ce qui s’y trouvait, sans nouvelle clé inventée', () => {
  const p = profilDepuisLaDemande(ANCIENNE, '2026-11-20T10:00:00Z');
  assert.deepEqual(Object.keys(p).sort(), ['avant_appel', 'cote_min', 'freq_hebdo', 'jour_sl', 'jours_disponibles', 'terrain']);
  for (const cle of ['critere_intensite', 'critere_denivele', 'volume_hebdo_actuel', 'sortie_longue_actuelle', 'glucides_cible', 'trail_montees']) assert.ok(!(cle in p), cle);
  assert.deepEqual(p.avant_appel, { depuis: '1_3', experience_trail: 'debutant', attentes: 'Un cadre.', naissance: '1985', ville: 'Nantes' });
});

// ─── L'acceptation : la reprise dans le dossier ─────────────────────────────────────────────────────────────────────────────
test('l’acceptation d’une NOUVELLE demande : séances, durées et « Avant l’appel » arrivent au dossier, ni côte, ni tapis, ni critères, ni points trail, ni glucides', () => {
  const r = demande().demande.reponses;
  const p = profilDepuisLaDemande(r, '2026-12-03T10:00:00Z');
  assert.deepEqual(Object.keys(p).sort(), ['avant_appel', 'freq_hebdo', 'sortie_longue_actuelle', 'volume_hebdo_actuel']);
  assert.deepEqual([p.volume_hebdo_actuel, p.sortie_longue_actuelle, p.freq_hebdo], ['5h30', '2 h 30', '4']);
  // Les durées sont gardées telles que saisies : le moteur les relira comme au plan.
  assert.ok(plan.lireTemps(p.volume_hebdo_actuel) > 0 && plan.lireTemps(p.sortie_longue_actuelle) > 0);
  // « Avant l'appel » : UN objet, neuf champs au plus, rien d'autre ; la santé, le téléphone, la montre, Nolio n'y sont pas.
  assert.equal(typeof p.avant_appel, 'object');
  assert.deepEqual(p.avant_appel, { depuis: '3_5', experience_trail: 'intermediaire', courses_marquantes: 'Trail de 42 km', objectif_court: 'Le Trail des Crêtes, le 24 janvier 2027', objectif_moyen: 'Un trail de 60 km',
    attentes: 'Un cadre.', naissance: '1988', ville: 'Rennes' });
  assert.ok(Object.keys(p.avant_appel).every((k) => avant.CHAMPS_AVANT_APPEL.includes(k)));
  assert.ok(!JSON.stringify(p).match(/0612|montre|nolio|sante|gps_fc/i));
  // Une nouvelle demande n'a pas de course structurée : le formulaire d'objectif du coach n'est pas prérempli.
  assert.equal(courseDeLaDemande(r.objectif), null);
});

test('l’acceptation d’une ANCIENNE demande qui contient ces champs : elle les reprend toujours (côte, tapis, critères, points trail, glucides)', () => {
  const p = profilDepuisLaDemande(ENREGISTREE_AVANT(), '2026-12-03T10:00:00Z');
  assert.deepEqual(Object.keys(p).sort(), [
    'avant_appel', 'cote_min', 'critere_denivele', 'critere_intensite', 'freq_hebdo', 'glucides_cible', 'sortie_longue_actuelle', 'tapis', 'terrain',
    'trail_descentes', 'trail_fin', 'trail_montees', 'trail_technique', 'volume_hebdo_actuel',
  ]);
  assert.deepEqual([p.critere_intensite, p.critere_denivele], ['regulier', 'parfois']);
  assert.deepEqual([p.trail_montees, p.trail_descentes, p.trail_technique, p.trail_fin], ['fort', 'faible', 'neutre', 'faible']);
  assert.equal(p.glucides_cible, '60');
  assert.deepEqual(courseDeLaDemande(ENREGISTREE_AVANT().objectif), { course_nom: 'Trail des Crêtes', date_course: '2027-01-24', distance_km: '42', dplus_m: '1800', dmoins_m: '1750', temps_cible: '6h30' });
});

test('l’acceptation : le profil d’avant ne perd aucune clé, seules les clés reprises l’emportent ; tracé « par demande », au profil entier', () => {
  const ancien = { niveau: 'intermediaire', anciennete: 'plus_5', entrainement: 'structure', cout_trail: 'montees', glucides_cible: '30', cote_min: '7', notes: 'garde', avant_appel_autre: 'x' };
  const p = profilDepuisLaDemande(demande().demande.reponses, '2026-12-03T10:00:00Z', ancien);
  for (const [k, v] of Object.entries(ancien)) assert.equal(p[k], v, k);
  const repris = profilDepuisLaDemande(ENREGISTREE_AVANT(), '2026-12-03T10:00:00Z', ancien);
  assert.equal(repris.glucides_cible, '60', 'la clé reprise remplace la sienne seulement');
  const s = lire('lib/app/actionsDemandesCoaching.ts');
  assert.match(s, /profilDepuisLaDemande\(d\.reponses, d\.envoyee_le, \(await lireDossier\(service, athleteId\)\)\?\.fiche\.profil\)/);
  assert.match(s, /\.\.\.\(profil \? \{ profil \} : \{\}\) \}, 'demande', coach\.compteId\)/);
});

test('le formulaire d’objectif du coach se préremplit du chrono visé et du D− d’une ancienne demande', () => {
  assert.deepEqual(courseDeLaDemande({ kind: 'libre', nom: 'Trail des Crêtes', date: '2027-01-24', distance_km: 42, dplus_m: 1800, dmoins_m: 1750, temps_cible: '6h30' }),
    { course_nom: 'Trail des Crêtes', date_course: '2027-01-24', distance_km: '42', dplus_m: '1800', dmoins_m: '1750', temps_cible: '6h30' });
  assert.deepEqual(courseDeLaDemande({ kind: 'libre', nom: 'X', date: null, distance_km: null, dplus_m: null }), { course_nom: 'X' });
  // Le formulaire d'objectif a bien ces deux champs (sinon rien à préremplir).
  const page = lire('app/app/coach/nouveau/page.tsx');
  assert.ok(page.includes('dmoins_m') && page.includes('temps_cible'));
});

// ─── Enregistrer le profil ne perd rien ─────────────────────────────────────────────────────────────────────────────────────
const AVANT_APPEL = { depuis: '3_5', ville: 'Rennes', objectif_long: 'Un 100 km' };
const PROFIL_RICHE = {
  niveau: 'intermediaire', anciennete: 'plus_5', entrainement: 'structure', terrain: 'tres_pentu', cote_min: '12', tapis: 'oui',
  critere_intensite: 'regulier', critere_denivele: 'parfois', jours_disponibles: ['mardi', 'jeudi', 'samedi', 'dimanche'], jour_sl: 'dimanche', freq_hebdo: '4',
  trail_montees: 'fort', trail_descentes: 'faible', trail_technique: 'neutre', trail_fin: 'faible',
  volume_hebdo_actuel: '5h30', sortie_longue_actuelle: '2 h 30', glucides_cible: '60', avant_appel: AVANT_APPEL,
};
// Le formulaire du profil, comme l'envoie ProfilAthlete (sans les nouvelles clés, qu'il ne pose pas toutes).
function formulaire(extra = {}, sans = []) {
  const f = new FormData();
  const champs = { anciennete: 'plus_5', entrainement: 'structure', cote_min: '12', tapis: 'oui', critere_intensite: 'regulier', critere_denivele: 'parfois', jour_sl: 'dimanche', freq_hebdo: '4',
    trail_montees: 'fort', trail_descentes: 'faible', trail_technique: 'neutre', trail_fin: 'faible', ...extra };
  for (const [k, v] of Object.entries(champs)) if (!sans.includes(k)) f.append(k, v);
  for (const j of ['mardi', 'jeudi', 'samedi', 'dimanche']) f.append('jours_disponibles', j);
  return f;
}
test('enregistrerProfil (le coach) : les nouvelles clés traversent l’enregistrement', () => {
  const lu = lireProfil(formulaire(), 'son', PROFIL_RICHE);
  assert.ok(lu.profil, lu.erreur);
  for (const k of ['volume_hebdo_actuel', 'sortie_longue_actuelle', 'glucides_cible']) assert.equal(lu.profil[k], PROFIL_RICHE[k], k);
  assert.deepEqual(lu.profil.avant_appel, AVANT_APPEL);
  assert.deepEqual([lu.profil.critere_intensite, lu.profil.critere_denivele], ['regulier', 'parfois']);
  assert.deepEqual([lu.profil.trail_montees, lu.profil.trail_fin], ['fort', 'faible']);
  assert.equal(lu.profil.freq_hebdo, '4');
});
test('modifierMonProfil (l’athlète) : les nouvelles clés traversent aussi, et les critères de son coach restent', () => {
  const lu = lireProfil(formulaire({ critere_intensite: 'jamais' }), 'ton', PROFIL_RICHE);
  assert.ok(lu.profil, lu.erreur);
  for (const k of ['volume_hebdo_actuel', 'sortie_longue_actuelle', 'glucides_cible']) assert.equal(lu.profil[k], PROFIL_RICHE[k], k);
  assert.deepEqual(lu.profil.avant_appel, AVANT_APPEL);
  assert.equal(lu.profil.critere_intensite, 'regulier', 'l’athlète ne change pas les critères');
});
test('les points trail que le formulaire ne pose pas restent aussi', () => {
  const lu = lireProfil(formulaire({}, ['trail_montees', 'trail_descentes', 'trail_technique', 'trail_fin']), 'son', PROFIL_RICHE);
  assert.deepEqual([lu.profil.trail_montees, lu.profil.trail_descentes, lu.profil.trail_technique, lu.profil.trail_fin], ['fort', 'faible', 'neutre', 'faible']);
});
test('le formulaire peut poser le volume et la sortie longue : lus comme au plan, vidés, ou gardés s’ils ne sont pas posés', () => {
  const pose = lireProfil(formulaire({ volume_hebdo_actuel: '6h', sortie_longue_actuelle: '3 h' }), 'son', PROFIL_RICHE);
  assert.deepEqual([pose.profil.volume_hebdo_actuel, pose.profil.sortie_longue_actuelle], ['6h', '3 h']);
  const vide = lireProfil(formulaire({ volume_hebdo_actuel: '', sortie_longue_actuelle: '' }), 'son', PROFIL_RICHE);
  assert.ok(!('volume_hebdo_actuel' in vide.profil) && !('sortie_longue_actuelle' in vide.profil), 'un champ vidé s’efface');
  assert.equal(vide.profil.avant_appel.ville, 'Rennes');
  assert.equal(lireProfil(formulaire({ volume_hebdo_actuel: 'beaucoup' }), 'son', PROFIL_RICHE).erreur, regles.QUESTIONS_COACHING.semaine.volumeIllisible);
  assert.ok(lireProfil(formulaire({ sortie_longue_actuelle: '30min' }), 'son', PROFIL_RICHE).profil, 'sous 45 min : accepté');
  assert.ok(lireProfil(formulaire({ sortie_longue_actuelle: '45min' }), 'son', PROFIL_RICHE).profil);
});
test('un profil sans ces clés n’en reçoit pas ; enregistrerProfil lit le profil d’avant (le code)', () => {
  const lu = lireProfil(formulaire(), 'son', { niveau: 'intermediaire' });
  for (const k of ['volume_hebdo_actuel', 'sortie_longue_actuelle', 'glucides_cible', 'avant_appel']) assert.ok(!(k in lu.profil), k);
  const s = lire('lib/app/actionsCoaching.ts');
  assert.match(s, /lireProfil\(form, 'son', await profilDeLaFiche\(athleteId\)/);
  assert.match(lire('lib/app/actionsObjectifs.ts'), /lireProfil\(form, 'ton', await profilDeLaFiche\(fiche\.id\)/);
});

// ─── Ce qui ne part PAS au moteur ──────────────────────────────────────────────────────────────────────────────────────────
test('aucune de ces clés n’est dans CLES (hors critères, déjà envoyés) : elles restent dans le dossier', () => {
  const source = lire('lib/app/profilEntrainement.ts');
  const cles = JSON.parse(source.match(/^const CLES = (\[[^\]]*\]);/m)[1].replace(/'/g, '"'));
  assert.ok(cles.includes('critere_intensite') && cles.includes('critere_denivele'), 'les critères partent déjà');
  for (const k of ['volume_hebdo_actuel', 'sortie_longue_actuelle', 'glucides_cible', 'avant_appel', ...trail.POINTS_TRAIL.map((p) => p.champ)]) assert.ok(!cles.includes(k), k);
  // Ce qui part au questionnaire d'un objectif : le profil rempli de tout, filtré.
  const parti = profilPourLeQuestionnaire(PROFIL_RICHE);
  assert.deepEqual(Object.keys(parti).sort(), ['cote_min', 'critere_denivele', 'critere_intensite', 'freq_hebdo', 'jour_sl', 'jours_disponibles', 'niveau', 'tapis', 'terrain']);
  assert.ok(!JSON.stringify(parti).includes('avant_appel'));
  assert.equal(avant.CLES_GARDEES.length, 4);
});

// ─── La carte d'identité ─────────────────────────────────────────────────────────────────────────────────────────────────
const dossier = (profil, dernieres = {}) => ({
  fiche: { id: 'a1', nom: 'Fictif Un', mode: 'coaching', nolio_athlete_id: 'usr_f', cree_le: '2026-09-01T10:00:00Z', profil, fc_seuil1: 150, fc_seuil2: 170, vc_ms: 3.8, d_prime_m: 200,
    v_seuil1_ms: 3, reperes_sources: {}, semaine_reponse: { le: '2026-11-29', jours: ['mardi'] }, notes_coach: null },
  dernieres,
});
test('« À compléter » : côte, tapis, critères, points trail, volume, plus longue sortie ; une seule ligne pour les points trail', () => {
  const sans = champsManquants(dossier({}), {}, { nom: 'X', date: '2027-01-01', distance_km: '10', chrono: '' }).map((m) => m.cle);
  for (const k of ['cote_min', 'tapis', 'volume_hebdo_actuel', 'sortie_longue_actuelle', 'critere_intensite', 'critere_denivele', 'trail_forts']) assert.ok(sans.includes(k), k);
  assert.equal(sans.filter((k) => k.startsWith('trail_')).length, 1, 'pas de doublon');
  assert.ok(!sans.some((k) => /chrono|glucides|dmoins/.test(k)), 'rien d’autre n’est ajouté');
  const plein = champsManquants(dossier(PROFIL_RICHE), PROFIL_RICHE, { nom: 'X', date: '2027-01-01', distance_km: '10', chrono: '' }).map((m) => m.cle);
  assert.deepEqual(plein, []);
  const unSeul = champsManquants(dossier({ ...PROFIL_RICHE, sortie_longue_actuelle: undefined }), { ...PROFIL_RICHE, sortie_longue_actuelle: undefined }, { nom: 'X', date: '2027-01-01', distance_km: '10', chrono: '' }).map((m) => m.cle);
  assert.deepEqual(unSeul, ['sortie_longue_actuelle']);
});
test('la carte montre le volume et la plus longue sortie déclarés, les critères et les points trail', () => {
  const lignes = blocPeuChange(dossier(PROFIL_RICHE, { 'profil.volume_hebdo_actuel': { par: 'demande', le: '2026-12-03T10:00:00Z' } }), PROFIL_RICHE, null);
  const v = lignes.find((l) => l.cle === 'volume_hebdo_actuel');
  assert.deepEqual([v.libelle, v.valeur, v.modif], ['Volume par semaine, déclaré', '5h30', 'modifié le 03/12 par sa demande']);
  assert.equal(lignes.find((l) => l.cle === 'sortie_longue_actuelle').valeur, '2 h 30');
  assert.ok(lignes.find((l) => l.cle === 'critere_intensite').valeur && lignes.find((l) => l.cle === 'trail_forts').valeur);
  assert.equal(blocPeuChange(dossier({}), {}, null).find((l) => l.cle === 'volume_hebdo_actuel').valeur, null, 'sans réponse : « à remplir »');
});
test('« Avant l’appel » : neuf lignes, vides à remplir ; la fusion garde le reste du profil, un champ vidé s’efface', () => {
  const lignes = blocAvantAppel(dossier(PROFIL_RICHE, { profil: { par: 'coach', le: '2026-12-04T10:00:00Z' } }), PROFIL_RICHE);
  assert.equal(lignes.length, 9);
  assert.deepEqual(lignes.map((l) => l.valeur !== null), [true, false, false, false, false, true, false, false, true]);
  assert.equal(lignes[0].valeur, '3 à 5 ans');
  assert.equal(lignes[0].modif, 'modifié le 04/12 par toi');
  // La fusion : le profil ENTIER revient, avec avant_appel fusionné.
  const f = new FormData();
  f.append('ville', 'Nantes'); f.append('objectif_long', ''); f.append('naissance', '1990'); f.append('attentes', 'Un cadre');
  const lu = avant.lireFormAvantAppel(f, 2026);
  assert.ok(lu.avant);
  const fusion = avant.profilAvecAvantAppel(PROFIL_RICHE, lu.avant);
  assert.deepEqual(fusion.avant_appel, { depuis: '3_5', ville: 'Nantes', naissance: '1990', attentes: 'Un cadre' }, 'posés : remplacés ; vidé : effacé ; non posé : gardé');
  for (const [k, v] of Object.entries(PROFIL_RICHE)) if (k !== 'avant_appel') assert.deepEqual(fusion[k], v, k);
  assert.deepEqual(avant.profilAvecAvantAppel(null, { ville: 'Lyon' }), { avant_appel: { ville: 'Lyon' } });
  assert.ok(!('avant_appel' in avant.profilAvecAvantAppel({ niveau: 'x' }, {})), 'rien à garder : pas de clé');
  const mauvais = new FormData();
  mauvais.append('naissance', '88');
  assert.equal(avant.lireFormAvantAppel(mauvais, 2026).erreur, regles.QUESTIONS_COACHING.avantAppel.carte.illisible);
});
test('la carte modifie « Avant l’appel » par une action serveur : le profil entier, « par toi », fiche du coach seulement', () => {
  const s = lire('lib/app/actionsCoaching.ts');
  const action = s.slice(s.indexOf('export async function modifierAvantAppel'), s.indexOf('export async function enregistrerNotesCoach'));
  assert.match(action, /ficheAthlete\(coach\.compteId, athleteId\)/);
  assert.match(action, /profilAvecAvantAppel\(await profilDeLaFiche\(athleteId\), lu\.avant\)/);
  assert.match(action, /modifierDossier\(clientService\(\), athleteId, 'profil', profil, 'coach', coach\.compteId\)/);
  const carte = lire('components/app/CarteIdentite.tsx');
  assert.ok(carte.includes('blocAvantAppel(dossier, profil)') && carte.includes('<AvantAppelCoach'));
  // Jamais envoyé au moteur : le mot n'est nulle part dans le code qui parle au moteur.
  for (const f of ['lib/app/moteurV9.ts', 'lib/app/passeUnPlanV9.ts']) assert.ok(!lire(f).includes('avant_appel'), f);
});

test('la page d’essai de la demande : 404 en production, sans base ni réseau', () => {
  const page = lire('app/app/trame/demande/page.tsx');
  assert.match(page, /process\.env\.NODE_ENV === 'production'\) notFound\(\)/);
  assert.ok(!/supabase|fetch\(|lireAcces|clientService/.test(page));
  assert.match(lire('components/app/FormulaireCoaching.tsx'), /if \(essai\) \{[^}]*return;/);
});

// ─── Le bloc « Tes disponibilités » est retiré (02/12/2026, le coach) : le questionnaire du dimanche fait foi ────────────────────
test('une nouvelle demande : plus de jours, de temps de séance ni de jour de sortie longue ; le formulaire ne les pose plus', () => {
  const r = demande();
  assert.ok(r.ok, r.message);
  for (const k of ['jours', 'temps_seance', 'jour_sl']) assert.ok(!(k in r.demande.reponses), k);
  const form = lire('components/app/FormulaireCoaching.tsx');
  assert.ok(!/dispos|jour_sl|temps_seance/.test(form), 'le formulaire ne pose plus ces questions');
  const numeros = [...form.matchAll(/<Section n="(\d\d)"/g)].map((m) => m[1]);
  assert.deepEqual(numeros, ['01', '02', '03', '04', '05', '06', '07'], 'les sections sont renumérotées sans trou');
});
test('à l’acceptation d’une nouvelle demande : ni jours ni jour de sortie longue au dossier, mais les séances sont reprises ; une ancienne les garde', () => {
  const p = profilDepuisLaDemande(demande().demande.reponses, '2026-12-03T10:00:00Z');
  assert.ok(!('jours_disponibles' in p) && !('jour_sl' in p));
  assert.equal(p.freq_hebdo, '4');
  const ancien = profilDepuisLaDemande(ANCIENNE, '2026-11-20T10:00:00Z');
  assert.deepEqual([ancien.jours_disponibles, ancien.jour_sl], [['mardi', 'jeudi', 'samedi'], 'samedi']);
  assert.ok(lire('components/app/DemandeLue.tsx').includes('r.jours') && lire('components/app/DemandeLue.tsx').includes('r.jour_sl'), 'le coach lit encore les anciennes réponses');
});
test('la carte : « Semaine de départ » n’est plus « à compléter » avant le premier dimanche ; si le dossier l’a, elle s’affiche', () => {
  const sans = { cote_min: '10' };
  assert.ok(!champsManquants(dossier(sans), sans, null).some((m) => m.cle === 'depart'));
  assert.ok(!blocPeuChange(dossier(sans), sans, null).some((l) => l.cle === 'depart'));
  const avec = { ...sans, jours_disponibles: ['mardi', 'samedi'], jour_sl: 'samedi', freq_hebdo: '3' };
  const l = blocPeuChange(dossier(avec), avec, null).find((x) => x.cle === 'depart');
  assert.equal(l.valeur, 'mar, sam · sortie longue le samedi · 3 séances');
});

test('la montre et Nolio ne sont plus posés ni exigés ; une ancienne demande les garde lisibles', () => {
  assert.ok(demande().ok, 'sans montre ni Nolio, la demande est valide');
  const r = demande({ montre: 'gps_fc', nolio: 'oui' });
  assert.ok(r.ok && !('montre' in r.demande.reponses) && !('nolio' in r.demande.reponses), 'envoyés par un navigateur d’avant : ignorés');
  const f = lire('components/app/FormulaireCoaching.tsx');
  assert.ok(!/name="montre"|name="nolio"|Q\.montre/.test(f));
  assert.equal(regles.enClair.montre('gps_fc'), 'GPS avec FC');
  assert.equal(regles.enClair.nolio('oui'), 'Oui');
  assert.match(lire('components/app/DemandeLue.tsx'), /enClair\.montre\(r\.montre\)/);
});
