// Les alertes d'ouverture des inscriptions (10/12/2026).
//   node --test scripts/test-alerte-ouverture.mjs
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(sp, ctx, next) { try { return next(sp, ctx); } catch (e) { if (sp.startsWith('.') && !sp.endsWith('.ts')) return next(`${sp}.ts`, ctx); throw e; } } });
const { parisEnMs, alerteDue, contenuAlerte, maintenantParis } = await import('../lib/app/alerteOuverturePur.ts');
const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('Paris en millisecondes : heure d’hiver (UTC+1) et d’été (UTC+2)', () => {
  assert.equal(new Date(parisEnMs('2026-12-12T12:00')).toISOString(), '2026-12-12T11:00:00.000Z');
  assert.equal(new Date(parisEnMs('2027-07-01T12:00')).toISOString(), '2027-07-01T10:00:00.000Z');
  assert.equal(maintenantParis(Date.parse('2026-12-12T11:05:00Z')), '2026-12-12T12:05');
  assert.ok(Number.isNaN(parisEnMs('bof')));
});

const etat = (o = {}) => ({ ouverture: '2026-12-12T12:00', veilleEnvoyee: false, h1Envoyee: false, ...o });
const a = (iso) => Date.parse(iso);

test('la veille : à moins de 24 h, de 7 h à 22 h, une seule fois', () => {
  assert.equal(alerteDue(etat(), a('2026-12-11T11:00:00Z')), 'veille'); // 12 h à Paris, la veille
  assert.equal(alerteDue(etat(), a('2026-12-10T09:00:00Z')), null); // plus de 24 h avant
  assert.equal(alerteDue(etat({ veilleEnvoyee: true }), a('2026-12-11T11:00:00Z')), null);
  assert.equal(alerteDue(etat({ ouverture: '2026-12-12T03:00' }), a('2026-12-11T02:00:00Z')), null); // 3 h à Paris : pas de mail de nuit
  assert.equal(alerteDue(etat({ ouverture: '2026-12-12T03:00' }), a('2026-12-11T06:15:00Z')), 'veille'); // 7 h 15 à Paris
});

test('deux heures avant : à moins de deux heures, avant l’ouverture, une seule fois', () => {
  assert.equal(alerteDue(etat(), a('2026-12-12T09:00:00Z')), 'h1'); // 10 h à Paris, 2 h avant
  assert.equal(alerteDue(etat({ veilleEnvoyee: true }), a('2026-12-12T08:50:00Z')), null); // plus de 2 h : on attend le passage suivant
  assert.equal(alerteDue(etat(), a('2026-12-12T10:00:00Z')), 'h1');
  assert.equal(alerteDue(etat(), a('2026-12-12T10:40:00Z')), 'h1');
  assert.equal(alerteDue(etat({ h1Envoyee: true }), a('2026-12-12T10:40:00Z')), null);
  assert.equal(alerteDue(etat(), a('2026-12-12T11:00:00Z')), null); // l’ouverture est là
  assert.equal(alerteDue(etat(), a('2026-12-12T11:30:00Z')), null); // passée
});

test('le texte : le jour dit, la page d’inscription, le lien pour couper, pas de genre ni d’injection', () => {
  const e = { nom: 'Trail <b>des Crêtes</b>', ouverture: '2026-12-12T12:00', lien: 'https://exemple.fr/inscription', arret: 'https://x.fr/api/alertes/arret?c=1&k=2', appli: 'https://x.fr/app/courses' };
  const v = contenuAlerte('veille', e, a('2026-12-11T11:00:00Z'));
  assert.match(v.sujet, /ouvrent demain à 12 h/);
  assert.match(v.html, /href="https:\/\/exemple\.fr\/inscription"/);
  assert.match(v.html, /Couper ce rappel/);
  assert.ok(v.html.includes('&lt;b&gt;'), 'le nom est échappé');
  assert.ok(!v.html.includes('<b>des'), 'aucune balise venue du nom');
  const h = contenuAlerte('h1', { ...e, lien: null }, a('2026-12-12T10:00:00Z'));
  assert.match(h.texte, /moins de deux heures/);
  assert.match(h.html, /href="https:\/\/x\.fr\/app\/courses"/);
  for (const t of [v.texte, h.texte]) assert.ok(!/·e|\(e\)/.test(t), 'rien de genré');
  const lointain = contenuAlerte('veille', { ...e, ouverture: '2026-12-14T09:30' }, a('2026-12-13T08:00:00Z'));
  assert.match(lointain.texte, /demain|lundi 14 décembre/);
});

test('le câblage : cron à chaque heure, migration, mot sous le champ d’ouverture', () => {
  const crons = JSON.parse(lire('vercel.json')).crons.filter((c) => c.path === '/api/alertes/ouvertures');
  assert.deepEqual(crons.map((c) => c.schedule), Array.from({ length: 24 }, (_, h) => `0 ${h} * * *`), 'une fois par heure : l’offre Vercel n’accepte pas plus d’un passage par jour et par ligne');
  const sql = lire('supabase/migrations/20261210100000_alertes_ouverture.sql');
  for (const mot of ['alerte_veille_le', 'alerte_h1_le', 'alerte_arretee', 'courses_saison_alertes_a_zero']) assert.ok(sql.includes(mot), mot);
  assert.match(lire('components/app/saison/CalendrierSaison.tsx'), /On te prévient par e-mail la veille et deux heures avant/);
  assert.match(lire('app/api/alertes/ouvertures/route.ts'), /CRON_SECRET/);
});
