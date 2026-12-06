import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireNotes, ecrireNotes, ajouterNote, effacerNote, dateLisible } from '../lib/app/notesDatees.ts';

test('un ancien texte devient une note, datée de sa dernière modification', () => {
  assert.deepEqual(lireNotes('Genou fragile', '2026-12-06'), [{ le: '2026-12-06', texte: 'Genou fragile' }]);
  assert.deepEqual(lireNotes('', null), []);
});
test('ajouter garde les anciennes, la plus récente en haut ; aller-retour sans perte', () => {
  let n = lireNotes('Ancien texte', '2026-12-06');
  n = ajouterNote(n, 'Deuxième\nsur deux lignes', '2026-12-08');
  assert.equal(n[0].texte, 'Deuxième\nsur deux lignes');
  assert.equal(n.length, 2);
  assert.deepEqual(lireNotes(ecrireNotes(n)), n);
  assert.deepEqual(ajouterNote(n, '   ', '2026-12-09'), n);
});
test('effacer retire une seule note', () => {
  const n = ajouterNote(lireNotes('A', '2026-12-01'), 'B', '2026-12-02');
  assert.deepEqual(effacerNote(n, 0).map((x) => x.texte), ['A']);
});
test('date lisible, et les gestes revérifient le coach', () => {
  assert.equal(dateLisible('2026-12-06'), '06/12/2026');
  const src = readFileSync(new URL('../lib/app/actionsCoaching.ts', import.meta.url), 'utf8');
  assert.match(src, /ajouterNoteCoach[\s\S]*?coachConnecte\(\)/);
  assert.match(src, /effacerNoteCoach[\s\S]*?coachConnecte\(\)/);
});
