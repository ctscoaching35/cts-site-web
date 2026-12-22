// Les pages des tests, épurées (maquette validée par le coach le 22/12/2026) : rien n'est retiré, les explications se
// replient ; les consignes de sécurité restent visibles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { PAGES_DES_TESTS, presentation, pageDuTest } = await import('../lib/app/pagesDesTests.ts');
const profil = readFileSync(new URL('../components/app/ProfilGratuit.tsx', import.meta.url), 'utf8');

test('chaque phrase des rubriques est à l’écran, sauf celles que le bandeau, les consignes ou la saisie redisent', () => {
  // Les seules phrases redites autrement, par rubrique et par rang (voir la maquette).
  const redites = {
    'vitesse-critique': ['Ce que tu relèves 2', 'Les erreurs à éviter 2'],
    parole: ['Le matériel et le terrain 0', 'Le matériel et le terrain 1', 'Le matériel et le terrain 2', 'Le matériel et le terrain 3', 'Ce que tu relèves 0', 'Les erreurs à éviter 2'],
    'fc-seuil-2': ['Le matériel et le terrain 1', 'Les erreurs à éviter 1', 'Les erreurs à éviter 2'],
  };
  for (const page of PAGES_DES_TESTS) {
    const { consignes, replis } = presentation(page);
    const vus = [...consignes, ...replis.flatMap((r) => r.points)];
    const absentes = [...page.avant, ...page.apres].flatMap((r) => r.points.map((p, i) => (vus.includes(p) ? null : `${r.titre} ${i}`))).filter(Boolean);
    assert.deepEqual(absentes, redites[page.slug], page.slug);
    assert.ok(vus.includes(page.exemple), 'l’exemple');
    assert.ok(replis.every((r) => r.points.length > 0 && r.points.every(Boolean)), 'aucun repli vide');
  }
});

test('les consignes de sécurité sont visibles, et l’échauffement ouvre les étapes', () => {
  const vc = presentation(pageDuTest('vitesse-critique'));
  assert.ok(vc.consignes.some((c) => /douleur, un malaise ou un essoufflement anormal : arrête-toi/.test(c)));
  assert.ok(vc.consignes.some((c) => c.startsWith('Sans douleur ni blessure en cours.')));
  assert.equal(vc.prudence, true);
  assert.deepEqual(PAGES_DES_TESTS.map((p) => presentation(p).etapes[0]), [
    { quoi: 'Échauffement · 15 à 20 min', consigne: 'Footing facile, puis quelques accélérations progressives.' },
    { quoi: 'Échauffement · 10 min', consigne: 'Très faciles.' },
    { quoi: 'Échauffement · 15 min', consigne: 'Quelques accélérations progressives.' },
  ]);
});

test('la page : « En savoir plus » replié, la mention médicale visible, le test 01 d’abord sans vitesse critique', () => {
  assert.match(profil, /<details key=\{r\.titre\}>/);
  assert.doesNotMatch(profil, /<details[^>]*\sopen/);
  assert.match(profil, /const bloque = page\.slug === 'fc-seuil-2' && !vcConnue;/);
  assert.ok(profil.indexOf('{bloque && (') < profil.indexOf('<DetailDuTest'), 'en tête de page');
  assert.match(profil, /Ces repères informent, ils ne remplacent pas un avis médical personnalisé\./);
  assert.equal(profil.split('<CarteSaisie ').length - 1, 3, 'la saisie groupée reste');
});
