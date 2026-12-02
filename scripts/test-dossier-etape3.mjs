#!/usr/bin/env node
/**
 * LE DOSSIER UNIQUE, ÉTAPE 3 : la carte d'identité de l'athlète. Cas fictifs, sans réseau ni base :
 * le texte « modifié le … par … », la date du profil, un champ vide, « À compléter », les notes du coach (fiche à lui), et la
 * garde : `notes_coach` ne sort jamais vers l'athlète.
 *
 *   node --test scripts/test-dossier-etape3.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import test from 'node:test';

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return nextResolve(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const { etiquetteModif, derniereModif, noterPourLeCoach, lireDossier } = await import('../lib/app/dossier.ts');
const { blocPeuChange, blocQui, champsManquants, signauxAContacter, signauxDuDimanche } = await import('../lib/app/identiteAthlete.ts');

const LE = '2026-12-03T10:00:00Z';
const dossier = (fiche = {}, dernieres = {}) => ({
  fiche: { id: 'a1', nom: 'Fictif Un', mode: 'coaching', nolio_athlete_id: 'usr_f', cree_le: '2026-09-01T10:00:00Z', profil: null, fc_seuil1: null, fc_seuil2: null, vc_ms: null, d_prime_m: null,
    v_seuil1_ms: null, reperes_sources: {}, semaine_reponse: null, notes_coach: null, ...fiche },
  dernieres,
});

test('etiquetteModif : un texte par auteur', () => {
  assert.equal(etiquetteModif({ par: 'athlete', le: LE }), 'modifié le 03/12 par lui');
  assert.equal(etiquetteModif({ par: 'coach', le: LE }), 'modifié le 03/12 par toi');
  assert.equal(etiquetteModif({ par: 'dimanche', le: LE }), 'modifié le 03/12 par son dimanche');
  assert.equal(etiquetteModif({ par: 'nolio', le: LE }), 'lu dans Nolio le 03/12');
  assert.equal(etiquetteModif({ par: 'demande', le: LE }), 'modifié le 03/12 par sa demande');
  assert.equal(etiquetteModif({ par: 'site', le: LE }), 'modifié le 03/12 par le site');
  assert.equal(etiquetteModif({ par: 'reprise', le: LE }), 'repris de l’ancienne fiche le 03/12');
  assert.equal(etiquetteModif(undefined), '');
  assert.equal(etiquetteModif({ par: 'inconnu', le: LE }), '');
  assert.equal(etiquetteModif({ par: 'coach', le: 'pas une date' }), 'modifié par toi');
});

test('la date d\'une clé du profil : la plus récente entre « profil » et « profil.<clé> »', () => {
  const d = { profil: { par: 'athlete', le: '2026-12-05T10:00:00Z' }, 'profil.cote_min': { par: 'reprise', le: '2026-09-01T10:00:00Z' } };
  assert.deepEqual(derniereModif(d, 'profil.cote_min'), d.profil);
  const e = { profil: { par: 'athlete', le: '2026-09-01T10:00:00Z' }, 'profil.cote_min': { par: 'reprise', le: '2026-12-05T10:00:00Z' } };
  assert.deepEqual(derniereModif(e, 'profil.cote_min'), e['profil.cote_min']);
  assert.equal(derniereModif({}, 'profil.tapis'), undefined);
  assert.deepEqual(derniereModif({ fc_seuil1: d.profil }, 'fc_seuil1'), d.profil);
});

test('un champ jamais modifié ou vide : « à remplir », sans date', () => {
  const lignes = blocPeuChange(dossier(), {}, null);
  const fc1 = lignes.find((l) => l.cle === 'fc_seuil1');
  assert.equal(fc1.valeur, null);
  assert.equal(fc1.modif, '');
  const avec = blocPeuChange(dossier({ fc_seuil1: 150 }, { fc_seuil1: { par: 'coach', le: LE } }), {}, null).find((l) => l.cle === 'fc_seuil1');
  assert.equal(avec.valeur, '150 bpm');
  assert.equal(avec.modif, 'modifié le 03/12 par toi');
  // La côte prend la date du profil entier.
  const cote = blocPeuChange(dossier({}, { profil: { par: 'athlete', le: LE } }), { cote_min: '12' }, null).find((l) => l.cle === 'cote_min');
  assert.equal(cote.valeur, '12 min');
  assert.equal(cote.modif, 'modifié le 03/12 par lui');
  // L'indice est calculé : jamais de date d'auteur, une note.
  const indice = blocPeuChange(dossier(), {}, '0,93 · plutôt endurant').find((l) => l.cle === 'indice');
  assert.equal(indice.valeur, '0,93 · plutôt endurant');
  assert.equal(indice.modif, '');
});

test('bloc « Qui il est » : offre, course, dernier dimanche', () => {
  const l = blocQui(dossier({ mode: 'plan', semaine_reponse: { le: '2026-11-29', jours: ['mardi', 'samedi'], jour_sl: 'samedi', nb_seances: 3 } }),
    { nom: 'Course inventée', date: '2027-01-24', distance_km: '42', chrono: '6:30' });
  assert.equal(l.find((x) => x.cle === 'offre').valeur, 'Plan');
  assert.match(l.find((x) => x.cle === 'course').valeur, /Course inventée.*42 km.*6:30/);
  assert.match(l.find((x) => x.cle === 'dimanche').valeur, /mar, sam.*sortie longue le samedi.*3 séances/);
  assert.equal(blocQui(dossier(), null).find((x) => x.cle === 'dimanche').valeur, null);
});

test('champsManquants : la liste claire, avec l\'ancre de chaque ligne ; tout rempli : liste vide', () => {
  const vide = champsManquants(dossier(), {}, null);
  assert.deepEqual(vide.map((m) => m.cle), ['fc_seuil1', 'fc_seuil2', 'vc_ms', 'cote_min', 'tapis', 'critere_intensite', 'critere_denivele', 'trail_forts', 'volume_hebdo_actuel', 'sortie_longue_actuelle', 'dimanche', 'course']);
  assert.ok(vide.every((m) => m.ancre === `identite-${m.cle}` && m.libelle));
  const plein = dossier({ fc_seuil1: 150, fc_seuil2: 170, vc_ms: 3.8, semaine_reponse: { le: '2026-11-29', jours: ['mardi'] } });
  const profil = { cote_min: '10', tapis: 'oui', critere_intensite: 'jamais', critere_denivele: 'regulier', jours_disponibles: ['mardi'], jour_sl: 'mardi', freq_hebdo: '3',
    volume_hebdo_actuel: '4h30', sortie_longue_actuelle: '2h', trail_montees: 'fort' };
  const course = { nom: 'X', date: '2027-01-01', distance_km: '10', chrono: '' };
  assert.deepEqual(champsManquants(plein, profil, course), []);
  // Un plan : la course objectif n'est pas demandée ; la côte donnée, le tapis ne manque pas.
  assert.ok(!champsManquants(dossier({ mode: 'plan' }), { cote_min: '5' }, null).some((m) => m.cle === 'course' || m.cle === 'tapis'));
  // Sans le profil donné, celui du dossier.
  assert.ok(!champsManquants(dossier({ profil: { cote_min: '8' } }), undefined, null).some((m) => m.cle === 'cote_min'));
});

test('À contacter : douleur, arrêt, fatigue, feu vert pas encore', () => {
  const sig = (r) => signauxAContacter(dossier({ semaine_reponse: { le: '2026-11-30', ...r } }), '2026-12-02').map((x) => x.texte);
  assert.deepEqual(sig({ reprise_douleur: 'un_peu' }), ['douleur déclarée le 30/11']);
  assert.deepEqual(sig({ reprise_douleur: 'trop' }), ['douleur déclarée le 30/11']);
  assert.deepEqual(sig({ arret: 'semaine', semaines_arret: 2 }), ['arrêt déclaré le 30/11']);
  assert.deepEqual(sig({ arret: 'quelques_jours' }), ['arrêt déclaré le 30/11']);
  assert.deepEqual(sig({ fatigue: true }), ['fatigue déclarée le 30/11']);
  assert.deepEqual(sig({ feu_vert: 'pas_encore' }), ['reprise pas encore possible le 30/11']);
  // Rien : réponses « normales », clés absentes, `semaines_arret` seul.
  assert.deepEqual(sig({ arret: 'non', fatigue: false, reprise_douleur: 'aucune', feu_vert: 'oui' }), []);
  assert.deepEqual(sig({ semaines_arret: 3 }), []);
  assert.deepEqual(signauxDuDimanche(null), []);
});

test('À contacter : le silence (2 dimanches), le nouveau coaché, non relié à Nolio, le plan acheté', () => {
  const rep = (le) => ({ le, jours: ['mardi'] });
  // Réponse du lundi 23/11 ; dimanches 29/11 et 06/12 passés le 07/12 : silence. Le 02/12 : un seul dimanche passé.
  assert.deepEqual(signauxAContacter(dossier({ semaine_reponse: rep('2026-11-23') }), '2026-12-07').map((x) => x.cle), ['silence']);
  assert.deepEqual(signauxAContacter(dossier({ semaine_reponse: rep('2026-11-23') }), '2026-12-02'), []);
  // Sans aucune réponse : depuis la création de la fiche (plus de 14 jours).
  assert.deepEqual(signauxAContacter(dossier(), '2026-12-02').map((x) => x.cle), ['silence']);
  // Nouveau coaché : fiche de moins de 14 jours.
  assert.deepEqual(signauxAContacter(dossier({ cree_le: '2026-11-25T10:00:00Z' }), '2026-12-02'), []);
  // Non relié à Nolio : pas de silence, mais une douleur compte.
  assert.deepEqual(signauxAContacter(dossier({ nolio_athlete_id: null }), '2026-12-02'), []);
  assert.deepEqual(signauxAContacter(dossier({ nolio_athlete_id: null, semaine_reponse: { le: '2026-11-30', arret: 'semaine' } }), '2026-12-02').map((x) => x.cle), ['arret']);
  // Plan acheté sans suivi : rien.
  assert.deepEqual(signauxAContacter(dossier({ mode: 'plan', semaine_reponse: { le: '2026-11-30', arret: 'semaine' } }), '2026-12-07'), []);
});

function fauxService({ coachDeLaFiche = 'coach-1' } = {}) {
  const appels = [];
  return {
    appels,
    from: () => {
      const filtres = {};
      const q = { select: () => q, eq: (k, v) => { filtres[k] = v; return q; },
        maybeSingle: async () => ({ data: filtres.coach_id === coachDeLaFiche ? { id: filtres.id } : null }) };
      return q;
    },
    rpc: async (nom, args) => { appels.push({ nom, ...args }); return { data: null, error: null }; },
  };
}

test('les notes : modifier_dossier avec « notes_coach » et « coach »', async () => {
  const s = fauxService();
  const r = await noterPourLeCoach(s, 'coach-1', 'a1', '  Une note.  ', 'coach-1');
  assert.equal(r.ok, true);
  assert.deepEqual(s.appels, [{ nom: 'modifier_dossier', p_athlete: 'a1', p_champ: 'notes_coach', p_valeur: 'Une note.', p_par: 'coach', p_compte: 'coach-1' }]);
  const v = fauxService();
  await noterPourLeCoach(v, 'coach-1', 'a1', '   ', 'coach-1');
  assert.equal(v.appels[0].p_valeur, null);
});

test('les notes : refusées si la fiche n\'est pas à ce coach, ou trop longues', async () => {
  const s = fauxService({ coachDeLaFiche: 'autre-coach' });
  const r = await noterPourLeCoach(s, 'coach-1', 'a1', 'x', 'coach-1');
  assert.equal(r.ok, false);
  assert.equal(s.appels.length, 0);
  const t = fauxService();
  assert.equal((await noterPourLeCoach(t, 'coach-1', 'a1', 'x'.repeat(4001), 'coach-1')).ok, false);
  assert.equal(t.appels.length, 0);
});

test('lireDossier : colonnes nommées (jamais « * »), dernières modifications rangées par champ', async () => {
  let colonnes = '';
  const service = { from: (t) => {
    const q = { select: (c) => { if (t === 'athletes_coaches') colonnes = c; return q; }, eq: () => q,
      maybeSingle: async () => ({ data: { id: 'a1', nom: 'F', mode: 'plan', notes_coach: 'n' }, error: null }),
      then: (ok) => ok({ data: [{ champ: 'vc_ms', par: 'coach', le: LE }] }) };
    return q;
  } };
  const d = await lireDossier(service, 'a1');
  assert.notEqual(colonnes, '*');
  assert.ok(colonnes.includes('notes_coach'));
  assert.equal(d.fiche.mode, 'plan');
  assert.deepEqual(d.dernieres.vc_ms, { par: 'coach', le: LE });
  assert.equal(await lireDossier({ from: () => { throw new Error('x'); } }, 'a1'), null);
});

// La garde : `notes_coach` n'apparaît que dans les fichiers du coach. Aucun fichier qui sert l'app de l'athlète, aucun composant
// destiné au navigateur de l'athlète, aucune lecture « * » mise en forme pour lui ne doit le nommer.
test('notes_coach ne sort jamais vers l\'athlète', () => {
  const racine = new URL('..', import.meta.url).pathname;
  const parcourir = (dossier) => readdirSync(join(racine, dossier)).flatMap((n) => {
    const chemin = join(dossier, n);
    if (statSync(join(racine, chemin)).isDirectory()) return n === 'node_modules' ? [] : parcourir(chemin);
    return /\.(ts|tsx)$/.test(n) ? [chemin] : [];
  });
  const trouves = ['lib', 'app', 'components'].flatMap(parcourir).filter((f) => readFileSync(join(racine, f), 'utf8').includes('notes_coach')).sort();
  assert.deepEqual(trouves, [
    'app/app/trame/identite/page.tsx',    // la page d'essai, données inventées, 404 en production
    'components/app/CarteIdentite.tsx',  // l'espace du coach
    'lib/app/actionsCoaching.ts',         // l'action du coach (commentaire)
    'lib/app/dossier.ts',                 // le dossier (liste des champs, lecture nommée)
  ].sort(), `notes_coach apparaît dans un fichier inattendu : ${trouves.join(', ')}`);
  // La fiche mise en forme pour les écrans (coaching.ts, athletesCoaches) ne reprend que des colonnes nommées : pas de notes.
  assert.ok(!readFileSync(join(racine, 'lib/app/coaching.ts'), 'utf8').includes('notes_coach'));
  // Les composants du navigateur de l'athlète ne reçoivent pas le dossier du coach.
  for (const f of ['components/app/ProfilAthlete.tsx', 'components/app/NotesCoach.tsx']) assert.ok(!readFileSync(join(racine, f), 'utf8').includes('notes_coach'));
});
