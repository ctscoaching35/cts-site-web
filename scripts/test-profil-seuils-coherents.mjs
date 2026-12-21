// La FC au seuil 1 doit représenter 85 à 93 % de la FC au seuil 2 (règle du moteur SEUIL1_COHERENT, reprise le 21/12/2026) :
// sinon la saisie est refusée en clair, au lieu de vider la fenêtre du Tempo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(sp, ctx, next) { try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; } } });

const { calculer, SAISIE_VIDE } = await import('../lib/app/profilGratuit.ts');
const base = { ...SAISIE_VIDE, e1t: '3:00', e1d: '800', e2t: '12:00', e2d: '3000' };

test('seuils cohérents : acceptés ; seuil 1 trop bas ou trop haut : refusés', () => {
  assert.equal(calculer({ ...base, fc1: '159', fc2: '175' }, '2026-12-21').ok, true); // 90,9 %
  assert.equal(calculer({ ...base, fc1: '149', fc2: '175' }, '2026-12-21').ok, true); // 85,1 %
  const trop = calculer({ ...base, fc1: '170', fc2: '175' }, '2026-12-21'); // 97 %
  assert.equal(trop.ok, false);
  assert.match(trop.message, /entre 85 et 93 %/);
  assert.equal(calculer({ ...base, fc1: '140', fc2: '175' }, '2026-12-21').ok, false); // 80 %
});

test('sans FC au seuil 1 ou sans FC au seuil 2 : aucune règle ne s’applique', () => {
  assert.equal(calculer({ ...base, fc2: '175' }, '2026-12-21').ok, true);
  assert.equal(calculer({ ...base, fc1: '120' }, '2026-12-21').ok, true);
});
