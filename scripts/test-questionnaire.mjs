#!/usr/bin/env node
/**
 * Le questionnaire d'achat plus court (P4, P5 ; décisions coach du 07/11/2026, « tout A »), sans réseau : la course de
 * référence, le format déduit de la distance et la note sous les séances par semaine (plancherSeances), qui ne dit plus que ce qui s'applique. Des cas fictifs ; la configuration
 * reprend les seuils de /v1/config du moteur (cts_intake.config_formulaire).
 *
 *   node --test scripts/test-questionnaire.mjs
 *
 * Node 22.18 ou plus (les fichiers .ts se lisent sans compilation).
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Les imports du site n'ont pas d'extension (« ./plan ») : on la leur donne.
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
const { champsVides, plancherSeances, placementReference, formatDepuisDistance } = await import('../lib/plan.ts');

const CONFIG = {
  temps_max_par_format: { TC: 7, TM: 15, TL: 24, UT: 70, R10: 2, R21: 3.5, R42: 7 },
  freq_min_par_format: { TC: 3, TM: 3, TL: 3, UT: 4, R10: 3, R21: 3, R42: 3 },
  freq_min_km_effort_seuil: 100,
  freq_min_au_dela_du_seuil: 4,
  freq_max_par_niveau: { debutant: 7, intermediaire: 7, confirme: 7 },
};
const course = (format, distance_km, dplus_m, niveau = 'intermediaire') => ({ ...champsVides, format, distance_km, dplus_m, niveau });

test('plus de tableau de temps (décision coach du 27/12/2026) ; la course de référence donne un temps estimé, sans bande', () => {
  const phrase = placementReference(course('TM', '50', '2500'), { km: '42', dplus: '2000', temps: '6h' });
  assert.match(phrase, /donne environ \dh\d\d ici/);
  assert.doesNotMatch(phrase, /devant|peloton|barrières|vainqueur/);
});

test('séances : l’ultra, son minimum de 4 dit par son format, avant le km-effort qu’il a toujours', () => {
  const p = plancherSeances(course('UT', '120', '6000'), CONFIG);
  assert.deepEqual(p, { min: 4, max: 7, note: 'Au moins 4 séances par semaine pour un ultra.' });
});

test('séances : 100 km-effort et plus, le minimum dit par la taille de la course', () => {
  // 90 km et 1 500 m D+ en Trail Long : 105 km-effort.
  assert.deepEqual(plancherSeances(course('TL', '90', '1500'), CONFIG),
    { min: 4, max: 7, note: 'Au moins 4 séances par semaine pour une course de cette taille (100 km-effort et plus).' });
  // Le seuil compris : 100 km-effort tout juste.
  assert.equal(plancherSeances(course('TM', '60', '4000'), CONFIG).min, 4);
});

test('séances (moteur 8.471) : le débutant monte à 7, plus de note de plafond ; la valeur vient de la config, 7 sans elle', () => {
  assert.deepEqual(plancherSeances(course('TC', '20', '500', 'debutant'), CONFIG), { min: 3, max: 7, note: '' });
  assert.equal(plancherSeances(course('TM', '55', '4500', 'debutant'), CONFIG).note,
    'Au moins 4 séances par semaine pour une course de cette taille (100 km-effort et plus).');
  const sans = { ...CONFIG }; delete sans.freq_max_par_niveau;
  assert.equal(plancherSeances(course('TC', '20', '500', 'debutant'), sans).max, 7);
  // Un plafond que le moteur rendrait quand même, il se dit : lu, jamais en dur.
  const plafonne = { ...CONFIG, freq_max_par_niveau: { debutant: 5, intermediaire: 7, confirme: 7 } };
  assert.deepEqual(plancherSeances(course('TC', '20', '500', 'debutant'), plafonne), { min: 3, max: 5, note: '5 au plus en débutant.' });
});

test('la grille des trois niveaux (17/11) : mêmes textes au questionnaire et à la demande de coaching, valeurs inchangées', async () => {
  const { textes } = await import('../lib/plan.ts');
  const { EXPERIENCES, PHRASE_SOUS_LA_GRILLE } = await import('../lib/grilleExperience.ts');
  assert.deepEqual(textes.niveau.options.map((o) => o.valeur), ['debutant', 'intermediaire', 'confirme']);
  assert.deepEqual(textes.niveau.options.map((o) => o.description), EXPERIENCES.map((e) => e.texte));
  assert.equal(EXPERIENCES[0].texte, 'Je cours régulièrement depuis moins de 2 ans, ou à l’envie, sans fractionné. Ma plus longue course fait moins de 20 km, ou je n’ai pas encore couru de trail. Je cours moins de 3 h par semaine.');
  assert.equal(EXPERIENCES[1].texte, 'Je cours régulièrement depuis 2 à 5 ans et j’ai déjà suivi un plan avec du fractionné. J’ai déjà couru un trail ou une course de 20 à 50 km. Je cours 3 à 5 h par semaine.');
  assert.equal(EXPERIENCES[2].texte, 'Je cours depuis plus de 5 ans, avec un plan structuré depuis plusieurs saisons. J’ai déjà couru un trail de plus de 50 km ou un marathon. Je cours plus de 5 h par semaine.');
  assert.equal(PHRASE_SOUS_LA_GRILLE, 'Si tu hésites entre deux cases, choisis la plus prudente : celle du niveau en dessous.');
  assert.equal(textes.niveau.sousLesCases, PHRASE_SOUS_LA_GRILLE);
  assert.equal(textes.niveau.options[0].formats, 'Formats ouverts : Trail Court et Trail Marathon.');
  assert.equal(textes.niveau.options[1].formats, undefined);
});

test('séances : le minimum de 3 seul, pas de note', () => {
  assert.deepEqual(plancherSeances(course('TM', '50', '2500'), CONFIG), { min: 3, max: 7, note: '' });
  assert.deepEqual(plancherSeances(course('R42', '42.195', '0', 'confirme'), CONFIG), { min: 3, max: 7, note: '' });
  assert.deepEqual(plancherSeances(course('', '', ''), CONFIG), { min: 3, max: 7, note: '' });
});

test('séances : les seuils se lisent dans la configuration', () => {
  const autre = { ...CONFIG, freq_min_km_effort_seuil: 80, freq_min_au_dela_du_seuil: 5 };
  assert.equal(plancherSeances(course('TL', '70', '1500'), autre).note,
    'Au moins 5 séances par semaine pour une course de cette taille (80 km-effort et plus).');
});

test('le format quand la config ne dit pas si la borne est incluse : 60 km reste un Trail Marathon, 100 km un Trail Long', () => {
  const config = { formats_par_distance: [['TC', 30], ['TM', 60], ['TL', 100], ['UT', null]] };
  assert.deepEqual(['29.9', '30', '60', '60,5', '100', '101'].map((km) => formatDepuisDistance(km, config)), ['TC', 'TM', 'TM', 'TL', 'TL', 'UT']);
});
