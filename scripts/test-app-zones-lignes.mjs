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

// Les séances par zone (05/12/2026) sont devenues les séances types dessinées (21/12/2026) : scripts/test-app-seances-types.mjs.
test('plus d’encart « Une séance pour chaque zone » : la ligne de la zone s’ouvre sur ses séances types', () => {
  assert.ok(!zones.includes('Une séance pour chaque zone'));
  assert.ok(!zones.includes('exemplesDeSeances') && !zones.includes('NOTE_EXEMPLES'));
  assert.ok(!/seanceZone|seancesZones/.test(zones + css), 'les classes de l’ancien encart sont parties');
  // Un accordéon sans script (coach, 06/12/2026 : « plus fluide, moins lourd ») : fermé par défaut, un seul volet ouvert à la fois.
  assert.match(zones, /<details name="seances-par-zone">/);
  assert.ok(!zones.includes('<details open'), 'fermées par défaut');
  // La ligne de la zone ne change pas : nom, RPE, FC, allure.
  assert.match(zones, /<b>\{z\.nom\}<\/b><span className=\{s\.rpe\}>RPE \{z\.rpe\}<\/span>/);
  assert.match(zones, /<span>FC<\/span><b className=\{clsx\(!v\.fc\.connue && s\.am\)\}>\{v\.fc\.texte\}<\/b>/);
  assert.match(zones, /<span>Allure \/km<\/span><b className=\{clsx\(!v\.allure\.connue && s\.am\)\}>\{v\.allure\.texte\}<\/b>/);
});

test('la liste des zones donne au VO2max « au-dessus du seuil 2 », comme ses séances (coach, 07/12/2026)', () => {
  // Décision 735 (21/12/2026) : le tableau lui-même porte « au-dessus du seuil 2 » (FC « bas » seule), plus de cas à part dans la liste.
  assert.doesNotMatch(zones, /i === 5 && !fc/);
  assert.match(readFileSync('lib/app/zonesDuProfil.ts', 'utf8'), /"fc": \{"bas": \["seuil2", 0\]\}, "allure_vc": \[100, 112\]/);
});
