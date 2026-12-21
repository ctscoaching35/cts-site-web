// « Tes zones » : une zone par ligne, colonnes alignées sur ordinateur (coach, 05/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const zones = readFileSync('components/app/habillage/Zones.tsx', 'utf8');
const css = readFileSync('components/app/habillage/habillage.module.css', 'utf8');

test('une ligne d’en-tête nomme les colonnes : zone, RPE, FC, allure', () => {
  assert.match(zones, /zonesTete[\s\S]*Zone[\s\S]*RPE[\s\S]*FC[\s\S]*Allure \/km/);
});

test('plus de notes sous la liste des zones : chaque séance dit quel repère suivre', () => {
  assert.ok(!zones.includes('NOTE_SEUIL2'));
  assert.ok(!zones.includes('Les allures valent sur le plat'));
});

test('plus de zones sur deux colonnes sur ordinateur', () => {
  assert.ok(!/\.zones \{ display: grid; grid-template-columns: repeat\(2/.test(css));
  assert.match(css, /\.zonesTete \{ display: none; \}/);
});

// Exemples de séances par zone (validés par le coach le 05/12/2026).
const seances = readFileSync('lib/app/seancesParZone.ts', 'utf8');

test('un encart à part, une carte par zone avec ressenti, séances et conseil', () => {
  for (let i = 0; i <= 6; i++) assert.match(seances, new RegExp(`case ${i}: return \\{`));
  assert.match(seances, /default: return null/);
  assert.match(seances, /20 \/ 15 \/ 10 min, 3 min d’endurance entre les blocs/);
  assert.match(seances, /5 montées de 4 min, au RPE 7\$\{enRetard\('en fin de montée'\)\}/);
  assert.match(zones, /<h2>Une séance pour chaque zone<\/h2>/);
  // VO2max à plat en blocs longs, à 105-108 % de la VC ; le sprint a ses strides (coach, 05/12/2026).
  assert.match(seances, /Blocs décroissants 4 \/ 3 \/ 2 \/ 1 min, 3 min en trottinant, puis 2 min 30, puis 2 min entre les blocs, \$\{vc_ms \? `\$\{allure\(vc_ms \* 1\.05\)\} à \$\{allure\(vc_ms \* 1\.08\)\}/);
  assert.match(seances, /6 à 8 strides de 10 à 20 s dans une côte/);
  // L'échelle (coach, 05/12/2026) : plus l'intensité monte, plus les blocs raccourcissent ; navettes pour qui n'a pas de longue côte.
  assert.match(seances, /3 montées de 10 min/);
  assert.match(seances, /Pyramide 5 \/ 8 \/ 10 \/ 8 \/ 5 min, 2 min en trottinant/);
  assert.match(seances, /Pyramide 4 \/ 6 \/ 8 \/ 6 \/ 4 min, 2 min en trottinant/);
  // VO2max en côte : des montées d'1 min, 2 séries de 6 (coach, 07/12/2026) ; la côte d'1 min a sa ligne en Seuil 1, Tempo, Seuil 2 et VO2max.
  assert.match(seances, /2 séries de 6 montées d’1 min, au RPE 8\$\{auDessus\}/);
  assert.match(seances, /2 × \(10 montées d’1 min dans ta côte au RPE 7, redescente au RPE 3\)/);
  assert.equal((seances.match(/terrain: 'Traileur citadin \(côte d’1 min\)'/g) || []).length, 4);
  assert.ok(!seances.includes('Côte courte'));
  assert.match(zones, /exemplesDeSeances\(i, valeursDeZone\(i, profil\), profil\.vc_ms, profil\.fc_seuil2\)/);
  // Déroulant (coach, 06/12/2026 : « plus fluide, moins lourd ») : un accordéon sans script, une seule zone ouverte à la fois.
  assert.match(zones, /<details name="seances-par-zone">/);
  assert.ok(!zones.includes('<details open'), 'fermées par défaut');
});

test('un repère inconnu est omis, rien des plans', () => {
  assert.match(seances, /v\.allure\.connue \? `\$\{v\.allure\.texte\} au km, ` : ''/);
  assert.match(seances, /v\.fc\.connue \? `\$\{v\.fc\.texte\} bpm, ` : ''/);
  assert.ok(!/\bplans?\b|prix|achat/i.test(seances.replace(/^\s*(\*|\/\/).*$/gm, '')));
});

test('EF : la borne de FC de la zone sur le plat et en vallonné, omise si elle est inconnue (coach, 07/12/2026)', () => {
  assert.match(seances, /45 min d’un seul tenant, \$\{al\}\$\{fc\}RPE 3/);
  assert.match(seances, /45 min sur un parcours vallonné, \$\{fc\}RPE 3 : c’est l’effort/);
});

test('la FC se donne sur les blocs longs dès la 3e minute, et sur les blocs courts en 2e partie de séance (coach, 07/12/2026 : la règle des 6 min ne tient pas)', () => {
  assert.match(seances, /const lue = v\.fc\.connue \? `\$\{v\.fc\.texte\} bpm \(à lire à partir de la 3e minute\), `/);
  assert.match(seances, /\$\{lue\}RPE 4-5/);
  assert.match(seances, /tu l’atteins plutôt en 2e partie de séance/);
  assert.equal((seances.match(/enRetard\('/g) || []).length, 5);
  assert.ok(!seances.includes('surLesLongs'));
  assert.ok(!seances.includes('n’a pas le temps de monter'));
});

test('VO2max : « FC au-dessus du seuil 2 », atteinte seulement en fin de séance ; sans seuil 2 connu, rien (coach, 07/12/2026)', () => {
  assert.equal((seances.match(/\$\{auDessus\}/g) || []).length, 3);
  assert.match(seances, /const auDessus = fc_seuil2 \? `, FC au-dessus de \$\{fc_seuil2\} bpm : la cinétique du VO2max/);
});

test('la liste des zones donne au VO2max « au-dessus du seuil 2 », comme ses séances (coach, 07/12/2026)', () => {
  // Décision 735 (21/12/2026) : le tableau lui-même porte « au-dessus du seuil 2 » (FC « bas » seule), plus de cas à part dans la liste.
  assert.doesNotMatch(zones, /i === 5 && !fc/);
  assert.match(readFileSync('lib/app/zonesDuProfil.ts', 'utf8'), /"fc": \{"bas": \["seuil2", 0\]\}, "allure_vc": \[100, 112\]/);
});
