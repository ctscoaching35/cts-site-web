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
  assert.match(seances, /2 × 20 min, 3 min d’endurance entre les blocs/);
  assert.match(seances, /6 montées de 4 min, au RPE 7 seul/);
  assert.match(zones, /<h2>Une séance pour chaque zone<\/h2>/);
  // VO2max à plat en blocs longs, à 105-108 % de la VC ; le sprint a ses strides (coach, 05/12/2026).
  assert.match(seances, /4 × 4 min, 2 min 30 de trot entre les blocs, \$\{vc_ms \? `\$\{allure\(vc_ms \* 1\.05\)\} à \$\{allure\(vc_ms \* 1\.08\)\}/);
  assert.match(seances, /6 à 8 strides de 10 à 20 s dans une côte/);
  // L'échelle (coach, 05/12/2026) : plus l'intensité monte, plus les blocs raccourcissent ; navettes pour qui n'a pas de longue côte.
  assert.match(seances, /3 montées de 10 min/);
  assert.match(seances, /3 × 10 min, 2 min de trot/);
  assert.match(seances, /4 × 6 min, 2 min de trot/);
  // VO2max en côte : 1 min 30 au plus (décision 9).
  assert.match(seances, /8 montées de 1 min 30, au RPE 8 seul/);
  assert.equal((seances.match(/terrain: 'Côte courte'/g) || []).length, 2);
  assert.match(zones, /exemplesDeSeances\(i, valeursDeZone\(i, profil\), profil\.vc_ms\)/);
  // Déroulant (coach, 06/12/2026 : « plus fluide, moins lourd ») : un accordéon sans script, une seule zone ouverte à la fois.
  assert.match(zones, /<details name="seances-par-zone">/);
  assert.ok(!zones.includes('<details open'), 'fermées par défaut');
});

test('un repère inconnu est omis, rien des plans', () => {
  assert.match(seances, /v\.allure\.connue \? `\$\{v\.allure\.texte\} au km, ` : ''/);
  assert.match(seances, /v\.fc\.connue \? `\$\{v\.fc\.texte\} bpm, ` : ''/);
  assert.ok(!/\bplans?\b|prix|achat/i.test(seances.replace(/^\s*(\*|\/\/).*$/gm, '')));
});
