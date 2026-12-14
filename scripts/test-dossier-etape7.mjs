#!/usr/bin/env node
/**
 * LE DOSSIER UNIQUE, ÉTAPE 7, LOT 1 (décisions du coach du 02/12/2026) : le coaché remplit ses deux critères dans son onglet Profil, et un
 * bloc « À compléter » liste ce que le moteur attend et qui manque. Cas fictifs, sans réseau ni base.
 *
 *   node --test scripts/test-dossier-etape7.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const MONDE = pathToFileURL(`${RACINE}scripts/_monde-app-gratuite.mjs`).href;
const REMPLACES = ['/lib/app/contexte.ts', '/lib/app/demandes.ts', '/lib/app/demonstrationPorte.ts', '/lib/app/nolio.ts', '/lib/app/supabase.ts'];
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/^(next\/(headers|navigation|cache)|react)$/.test(specifier)) return { url: MONDE, shortCircuit: true };
    if (specifier.startsWith('@/')) return nextResolve(pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href, context);
    let r;
    try { r = nextResolve(specifier, context); } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) r = nextResolve(`${specifier}.ts`, context); else throw e;
    }
    if (REMPLACES.some((f) => r.url.endsWith(f))) return { url: MONDE, shortCircuit: true };
    return r;
  },
});
const { aCompleter, ancreDuChamp, LIBELLES_A_COMPLETER } = await import(`${RACINE}lib/app/aCompleter.ts`);
const { lireProfil } = await import(`${RACINE}lib/app/profilEntrainement.ts`);
const { profilEstRempli, REPONSES_DU_PROFIL } = await import(`${RACINE}lib/app/pageAthleteSimple.ts`);
const { modifierDossier } = await import(`${RACINE}lib/app/dossier.ts`);
const lire = (f) => readFileSync(join(RACINE, f), 'utf8');

const COMPLET = {
  niveau: 'intermediaire', anciennete: '2_5', entrainement: 'plan', critere_intensite: 'parfois', critere_denivele: 'jamais', cote_min: '12',
  jours_disponibles: ['mardi', 'jeudi', 'dimanche'], jour_sl: 'dimanche', freq_hebdo: '3', volume_hebdo_actuel: '4h30', sortie_longue_actuelle: '2h',
};
const formulaire = (champs) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(champs)) for (const x of [].concat(v)) f.append(k, x);
  return f;
};

// ─── Les critères, lus pour « ton » ─────────────────────────────────────────────────────────────────────────────────────────
test('lireProfil : les critères du coaché sont lus pour « ton » comme pour « son »', () => {
  const champs = { anciennete: '2_5', entrainement: 'plan', cote_min: '12', jours_disponibles: ['mardi', 'jeudi', 'dimanche'], jour_sl: 'dimanche', freq_hebdo: '3',
    critere_intensite: 'regulier', critere_denivele: 'parfois' };
  for (const pour of ['ton', 'son']) {
    const lu = lireProfil(formulaire(champs), pour, { critere_intensite: 'jamais' }, {});
    assert.ok(lu.profil, lu.erreur);
    assert.deepEqual([lu.profil.critere_intensite, lu.profil.critere_denivele], ['regulier', 'parfois'], pour);
  }
  const vide = lireProfil(formulaire({ ...champs, critere_intensite: '', critere_denivele: '' }), 'ton', null, {}).profil;
  assert.ok(!('critere_intensite' in vide) && !('critere_denivele' in vide), 'jamais répondu : absent');
});

test('le formulaire du coaché ne redemande ni son expérience ni les données qui bougent (14/12/2026)', () => {
  const f = lire('components/app/ProfilAthlete.tsx');
  assert.ok(f.includes('{!moi && (\n      <fieldset'), 'son expérience : le coach seul');
  assert.ok(!f.includes('name="volume_hebdo_actuel"') && !f.includes('name="sortie_longue_actuelle"'));
  assert.ok(f.includes('name="terrain_quotidien"'));
});

// ─── Tracé par « athlete » ────────────────────────────────────────────────────────────────────────────────────────────────
test('modifierMonProfil : le profil lu pour « ton », critères compris, part au dossier par « athlete »', async () => {
  const a = lire('lib/app/actionsObjectifs.ts');
  const corps = a.slice(a.indexOf('export async function modifierMonProfil'));
  assert.match(corps, /lireProfil\(form, 'ton'/);
  assert.match(corps, /modifierDossier\(clientService\(\), fiche\.id, 'profil', lu\.profil, 'athlete', fiche\.compteId\)/);
  // L'appel tel qu'il part : le profil entier, critères compris, « athlete ».
  const appels = [];
  const faux = { rpc: async (nom, args) => { appels.push({ nom, ...args }); return { error: null }; } };
  const lu = lireProfil(formulaire({ anciennete: '2_5', entrainement: 'plan', cote_min: '12', jours_disponibles: ['mardi'], jour_sl: 'mardi', freq_hebdo: '1',
    critere_intensite: 'regulier', critere_denivele: 'jamais' }), 'ton', null, {});
  await modifierDossier(faux, 'fictif', 'profil', lu.profil, 'athlete');
  assert.equal(appels[0].p_par, 'athlete');
  assert.equal(appels[0].p_champ, 'profil');
  assert.deepEqual([appels[0].p_valeur.critere_intensite, appels[0].p_valeur.critere_denivele], ['regulier', 'jamais']);
});

// ─── « À compléter » ──────────────────────────────────────────────────────────────────────────────────────────────────────
test('À compléter : tout manque sur un profil vide, dans l’ordre du formulaire, chaque élément avec son ancre', () => {
  const l = aCompleter({}, true);
  assert.deepEqual(l.map((e) => e.cle), ['cote_min', 'jours_disponibles', 'jour_sl', 'freq_hebdo']);
  assert.ok(l.every((e) => e.ancre === ancreDuChamp(e.cle) && e.ancre === `profil-${e.cle}` && e.libelle === LIBELLES_A_COMPLETER[e.cle]));
  assert.deepEqual(aCompleter(null, true).length, 4);
});

test('À compléter : rien quand tout est rempli', () => {
  assert.deepEqual(aCompleter(COMPLET, true), []);
  // Plus de niveau (02/12/2026) : sans lui ni ses deux faits, rien ne manque.
  const { niveau, anciennete, entrainement, ...sansNiveau } = COMPLET;
  assert.deepEqual(aCompleter(sansNiveau, true), []);
});

test('À compléter : seulement ce qui manque ; ni son expérience ni les données qui bougent', () => {
  const { jour_sl, critere_denivele, volume_hebdo_actuel, ...reste } = COMPLET;
  assert.deepEqual(aCompleter(reste, true).map((e) => e.cle), ['jour_sl']);
  assert.deepEqual(aCompleter({ ...COMPLET, cote_min: 'beaucoup', jours_disponibles: [], freq_hebdo: '0', sortie_longue_actuelle: '  ' }, true).map((e) => e.cle),
    ['cote_min', 'jours_disponibles', 'freq_hebdo']);
  assert.deepEqual(aCompleter({ ...COMPLET, anciennete: undefined }, true).map((e) => e.cle), [], 'le niveau n’est plus attendu');
  assert.ok(!('niveau' in LIBELLES_A_COMPLETER));
});

test('À compléter : jamais le tapis, les points trail ni les tests ; jamais pour un acheteur ni le gratuit', () => {
  const cles = aCompleter({}, true).map((e) => e.cle);
  for (const k of ['tapis', 'trail_forts', 'trail_montees', 'fc_seuil1', 'fc_seuil2', 'vc_ms', 'glucides_cible', 'avant_appel']) assert.ok(!cles.includes(k), k);
  assert.deepEqual(aCompleter({}, false), []);
  assert.deepEqual(aCompleter(null, false), []);
  const page = lire('app/app/profil/page.tsx');
  assert.match(page, /aCompleter\(entrainement, ctx\.coache && entrainement !== null\)/);
  // Le gratuit sort avant (estGratuit) : le bloc vient après.
  assert.ok(page.indexOf('if (estGratuit(acces))') < page.indexOf('aCompleter(entrainement'));
  assert.match(page, /<ACompleter elements=\{manquants\} \/>/);
  assert.match(page, /manquants=\{manquants\.map\(\(m\) => m\.cle\)\}/);
});

test('chaque élément a son ancre et son repère dans le formulaire du coaché', () => {
  const f = lire('components/app/ProfilAthlete.tsx');
  for (const cle of Object.keys(LIBELLES_A_COMPLETER)) {
    if (cle.startsWith('critere_')) continue;
    assert.ok(f.includes(`ancre('${cle}')`) && f.includes(`repere('${cle}')`), cle);
  }
  assert.ok(f.includes('ancre(q.champ)') && f.includes('repere(q.champ)'));
});

test('la page d’essai est fermée en production, avec des données inventées', () => {
  const p = lire('app/app/trame/profil-coache/page.tsx');
  assert.match(p, /if \(process\.env\.NODE_ENV === 'production'\) notFound\(\);/);
  assert.ok(!/supabase|clientService|clientServeur|nolio/i.test(p.replace(/aucun réseau|Nolio/g, '')));
});

test('avant_appel n’est jamais posé par le formulaire du coaché', () => {
  assert.ok(!lire('components/app/ProfilAthlete.tsx').includes('avant_appel'));
  assert.ok(!lire('lib/app/aCompleter.ts').includes("'avant_appel'"));
});

// ─── Plus de niveau (décision du coach du 02/12/2026) ───────────────────────────────────────────────────────
const SANS_NIVEAU = { cote_min: '12', jours_disponibles: ['mardi', 'jeudi', 'dimanche'], jour_sl: 'dimanche', freq_hebdo: '3' };

test('plus de niveau à saisir : ni ancienneté, ni entraînement, ni « Son niveau » dans le formulaire du profil', () => {
  const f = lire('components/app/ProfilAthlete.tsx');
  for (const m of ['name="anciennete"', 'name="entrainement"', 'name="niveau_coach"', 'Ton niveau', 'Son niveau', 'lib/app/niveau']) assert.ok(!f.includes(m), m);
});

test('lireProfil : sans niveau, le profil s’enregistre (« ton » et « son »), plafond à 7 ; un niveau posé par le formulaire est ignoré', () => {
  for (const pour of ['ton', 'son']) {
    const lu = lireProfil(formulaire({ ...SANS_NIVEAU, freq_hebdo: '3' }), pour, null, { debutant: 3 });
    assert.ok(lu.profil, lu.erreur);
    for (const k of ['niveau', 'anciennete', 'entrainement', 'niveau_coach']) assert.ok(!(k in lu.profil), `${pour} : ${k}`);
  }
  const sept = lireProfil(formulaire({ ...SANS_NIVEAU, jours_disponibles: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], freq_hebdo: '7' }), 'ton', null, {});
  assert.ok(sept.profil, sept.erreur);
  const force = lireProfil(formulaire({ ...SANS_NIVEAU, anciennete: 'plus_5', entrainement: 'structure', niveau_coach: 'confirme' }), 'son', null, {}).profil;
  assert.ok(!('niveau' in force) && !('niveau_coach' in force) && !('anciennete' in force));
});

test('lireProfil : un enregistrement garde telles quelles les anciennes valeurs du niveau', () => {
  const ancien = { niveau: 'intermediaire', anciennete: '2_5', entrainement: 'plan', niveau_coach: 'confirme', freq_hebdo: '5' };
  for (const pour of ['ton', 'son']) {
    const lu = lireProfil(formulaire(SANS_NIVEAU), pour, ancien, {});
    assert.ok(lu.profil, lu.erreur);
    assert.deepEqual([lu.profil.niveau, lu.profil.anciennete, lu.profil.entrainement, lu.profil.niveau_coach], ['intermediaire', '2_5', 'plan', 'confirme'], pour);
    assert.equal(lu.profil.freq_hebdo, '3', 'le reste suit le formulaire');
  }
  // Le plafond d'un ancien niveau, lu dans /v1/config, s'applique encore.
  assert.ok('erreur' in lireProfil(formulaire(SANS_NIVEAU), 'ton', { niveau: 'debutant' }, { debutant: 2 }));
});

test('un coaché sans niveau, le reste rempli, sort de l’attente du profil', () => {
  assert.ok(!REPONSES_DU_PROFIL.includes('niveau'));
  const lu = lireProfil(formulaire(SANS_NIVEAU), 'son', null, {});
  assert.ok(lu.profil, lu.erreur);
  assert.equal(profilEstRempli(lu.profil), true);
  // La sortie de l'attente suit cette règle-là, et la fiche et l'espace coach la lisent aussi (une seule règle).
  const a = lire('lib/app/actionsCoaching.ts');
  assert.match(a, /if \(profilEstRempli\(lu\.profil\)\) await quitterLAttenteDuProfil\(/);
  assert.match(lire('lib/app/espaceCoach.ts'), /const profilComplet = profilEstRempli\(a\.profil\);/);
  assert.match(lire('app/app/coach/athlete/[id]/page.tsx'), /const profilRempli = profilEstRempli\(profil\);/);
  for (const f of ['lib/app/espaceCoach.ts', 'app/app/coach/athlete/[id]/page.tsx']) assert.ok(!/\['niveau', 'terrain', 'jour_sl'/.test(lire(f)), f);
});

test('les textes du profil ne parlent plus du niveau', () => {
  for (const f of ['app/app/profil/page.tsx', 'app/app/objectif/nouveau/page.tsx', 'app/app/coach/athlete/[id]/page.tsx', 'app/app/coach/nouveau/page.tsx'])
    assert.ok(!/(ton|son) niveau et (ta|sa) semaine habituelle/.test(lire(f)), f);
});

test('le terrain au quotidien : gardé sur la fiche, jamais effacé par un formulaire qui ne le pose pas, à la place de « à remplir » sur la carte', () => {
  const base = { cote_min: '12', jours_disponibles: ['mardi'], jour_sl: 'mardi', freq_hebdo: '1' };
  assert.equal(lireProfil(formulaire({ ...base, terrain_quotidien: 'plat' }), 'ton', null, {}).profil.terrain_quotidien, 'plat');
  assert.equal(lireProfil(formulaire(base), 'son', { terrain_quotidien: 'montagne' }, {}).profil.terrain_quotidien, 'montagne');
  assert.ok(!('terrain_quotidien' in lireProfil(formulaire({ ...base, terrain_quotidien: 'marais' }), 'ton', null, {}).profil));
});
