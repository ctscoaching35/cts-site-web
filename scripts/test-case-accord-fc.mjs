// La case d'accord FC s'affiche dès que l'enregistrement l'exige (31/12/2026) : la fiche d'un coaché ne la cache pas.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('les pages du profil passent au formulaire la case datée du compte', () => {
  for (const f of ['app/app/profil/page.tsx', 'app/app/profil/test/[test]/page.tsx'])
    assert.match(lire(f), /consentementDonne=\{Boolean\(gardee\?\.accordDonne\)\}/, f);
});

test('cette case est la même que celle qu’exige l’enregistrement', () => {
  assert.match(lire('lib/app/donneesGratuit.ts'), /accordDonne: Boolean\(data\?\.consentement_fc_le\),/);
  assert.match(lire('lib/app/actionsGratuit.ts'), /avecFc && !existant\?\.consentement_fc_le && !entree\.consentementFc/);
});
