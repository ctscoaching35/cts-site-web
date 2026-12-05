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
  for (let i = 0; i <= 5; i++) assert.match(seances, new RegExp(`case ${i}: return \\{`));
  assert.match(seances, /default: return null/);
  assert.match(seances, /3 × 12 min, 2 min d’endurance entre les blocs/);
  assert.match(seances, /6 montées de 3 min 30, au RPE 7 seul/);
  assert.match(zones, /<h2>Une séance pour chaque zone<\/h2>/);
  assert.ok(!zones.includes('<details'));
});

test('un repère inconnu est omis, rien des plans', () => {
  assert.match(seances, /v\.allure\.connue \? `\$\{v\.allure\.texte\} au km, ` : ''/);
  assert.match(seances, /v\.fc\.connue \? `\$\{v\.fc\.texte\} bpm, ` : ''/);
  assert.ok(!/\bplans?\b|prix|achat/i.test(seances.replace(/^\s*(\*|\/\/).*$/gm, '')));
});
