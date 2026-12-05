// « Tes zones » : une zone par ligne, colonnes alignées sur ordinateur (coach, 05/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const zones = readFileSync('components/app/habillage/Zones.tsx', 'utf8');
const css = readFileSync('components/app/habillage/habillage.module.css', 'utf8');

test('une ligne d’en-tête nomme les colonnes : zone, RPE, FC, allure', () => {
  assert.match(zones, /zonesTete[\s\S]*Zone[\s\S]*RPE[\s\S]*FC[\s\S]*Allure \/km/);
});

test('la note du seuil 2 passe sous la liste, plus dans une carte', () => {
  assert.ok(!zones.includes("z.nom === 'Seuil 2'"));
  assert.match(zones, /<\/ul>\s*<p className=\{s\.note\}><b>Seuil 2\.<\/b> \{NOTE_SEUIL2\}<\/p>/);
});

test('plus de zones sur deux colonnes sur ordinateur', () => {
  assert.ok(!/\.zones \{ display: grid; grid-template-columns: repeat\(2/.test(css));
  assert.match(css, /\.zonesTete \{ display: none; \}/);
});

// Exemples de séances par zone (validés par le coach le 05/12/2026).
const seances = readFileSync('lib/app/seancesParZone.ts', 'utf8');

test('chaque zone a ses exemples, plat puis côte, et ils s’affichent sous la zone', () => {
  for (let i = 0; i <= 6; i++) assert.match(seances, new RegExp(`case ${i}: return`));
  assert.match(seances, /3 × 12 min, 2 min d’endurance entre les blocs/);
  assert.match(seances, /6 montées de 3 min 30, RPE 7 seul/);
  assert.match(seances, /Pas de séance à part : les strides sont dans l’endurance/);
  assert.match(zones, /<summary>Exemples de séances<\/summary>/);
});

test('un repère inconnu est omis, rien des plans', () => {
  assert.match(seances, /v\.allure\.connue \? `\$\{v\.allure\.texte\}, ` : ''/);
  assert.match(seances, /v\.fc\.connue \? `\$\{v\.fc\.texte\} bpm, ` : ''/);
  assert.ok(!/\bplans?\b|prix|achat/i.test(seances.replace(/^\s*(\*|\/\/).*$/gm, '')));
});
