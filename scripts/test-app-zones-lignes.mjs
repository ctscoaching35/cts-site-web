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
