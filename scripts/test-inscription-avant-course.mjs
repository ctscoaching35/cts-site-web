/** Des inscriptions ne peuvent pas ouvrir après la course, à l'ajout comme à la modification. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({ resolve: (s, c, n) => n(s.startsWith('.') && !/\.\w+$/.test(s) ? `${s}.ts` : s, c) });
const { lireNouvelle, lireModification, MESSAGES } = await import(new URL('../lib/app/saison.ts', import.meta.url).href);

test('à l’ajout : refusé après la course, accepté avant', () => {
  const c = { nom: 'Trail inventé', date: '2027-05-10', etat: 'avenir' };
  assert.equal(lireNouvelle({ ...c, ouverture: '2027-06-01T09:00' }, '2026-12-22').message, MESSAGES.ouvertureTardive);
  assert.equal(lireNouvelle({ ...c, ouverture: '2027-02-01T09:00' }, '2026-12-22').ok, true);
});

test('à la modification : la date déjà connue de la course compte', () => {
  assert.equal(lireModification({ ouverture: '2027-06-01T09:00' }, { date: '2027-05-10' }).message, MESSAGES.ouvertureTardive);
  assert.equal(lireModification({ ouverture: '2027-05-10T09:00' }, { date: '2027-05-10' }).ok, true);
});
