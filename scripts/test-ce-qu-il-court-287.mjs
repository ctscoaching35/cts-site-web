#!/usr/bin/env node
/**
 * « CE QU'IL COURT » (décision 287 du coach, 30/11/2026) : la moyenne de ses 4 dernières semaines normales des 8 dernières. Et la note « Repos » (281) : chaque jour sans séance de course ni renfo. Cas inventés, sans
 * réseau, base ni Nolio.
 *
 *   node --test scripts/test-ce-qu-il-court-287.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const jour = (lundi, n) => new Date(Date.parse(`${lundi}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const SEMAINES = ['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'];
const LUNDI = '2026-11-30';
// Les semaines écrites par le site : la 6e en assimilation, la 7e en reprise, la 8e une charge que le coach a allégée dans Nolio.
const ECRITES = [
  { donnees: { lundi: SEMAINES[4], type: 'charge', gabarit: 'G1', volume_min: 300 }, branche: 4 },
  { donnees: { lundi: SEMAINES[5], type: 'assimilation', gabarit: 'G1', volume_min: 180 }, branche: 3 },
  { donnees: { lundi: SEMAINES[6], type: 'charge', gabarit: 'G7', volume_min: 200 }, branche: 1 },
  { donnees: { lundi: SEMAINES[7], type: 'charge', gabarit: 'G1', volume_min: 320 }, branche: 4 },
];
const FAUX = {
  '/lib/app/nolio.ts': `export const SPORTS_COURSE = ['spt_course']; export const nolioConfigure = () => true; export const moiNolio = async () => ({ id: 'usr_coach' }); export const sansVitesseImpossible = (r) => r;
export const listeNolio = async (c) => c.startsWith('planned/trainings/') ? globalThis.__prevues : c.startsWith('real/trainings/') ? globalThis.__reels : [];`,
  '/lib/app/supabase.ts': `export const clientService = () => ({ from: (table) => { const q = { select: () => q, eq: () => q, in: () => q, maybeSingle: async () => ({ data: { accord_le: 'x' } }),
  then: (ok, ko) => Promise.resolve({ data: table === 'athletes_coaches' ? [{ id: 'f1' }] : table === 'coaching' ? [{ plan_id: 'p1' }] : globalThis.__ecrites }).then(ok, ko) }; return q; } });`,
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    let r;
    try {
      r = nextResolve(specifier.startsWith('@/') ? pathToFileURL(`${RACINE}${specifier.slice(2)}.ts`).href : specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) r = nextResolve(`${specifier}.ts`, context);
      else throw e;
    }
    const cle = Object.keys(FAUX).find((f) => r.url.endsWith(f));
    return cle ? { url: `data:text/javascript,${encodeURIComponent(FAUX[cle])}`, shortCircuit: true } : r;
  },
});
const { lireLuAuDepart, semaineNormale } = await import(`${RACINE}lib/app/luAuDepart.ts`);

test('les semaines écrites : normale seulement une charge, hors décharge, fatigue, reprise et récupération', () => {
  assert.equal(semaineNormale({ type: 'charge', gabarit: 'G1' }, 4), true);
  for (const type of ['assimilation', 'affutage', 'affutage_1', 'course', 'recuperation', 'Affûtage', 'Récupération']) assert.equal(semaineNormale({ type }, 4), false, type);
  for (const d of [{ type: 'charge', gabarit: 'G2' }, { type: 'charge', gabarit: 'G7' }, { type: 'charge', echelle: { marche: 2 } }]) assert.equal(semaineNormale(d, 4), false);
  assert.equal(semaineNormale({ type: 'charge' }, 1), false, 'la remontée après un arrêt');
});

test('le volume : les 4 dernières normales ; ni assimilation, ni reprise, ni la charge que le coach a allégée sous 70 %', async () => {
  globalThis.__ecrites = ECRITES;
  const volumes = [400, 380, 360, 340, 310, 170, 150, 120];
  globalThis.__reels = volumes.map((min, i) => ({ id: `r${i}`, sport: 'spt_course', date_start: `${jour(SEMAINES[i], 2)}T08:00:00`, duration: { value: min * 60 } }));
  // La 8e : écrite à 320 min, il n'en reste que 120 de course prévues dans Nolio (le coach l'a allégée) ; la 5e : prévue comme écrite.
  globalThis.__prevues = [[4, 300], [7, 120]].map(([i, min]) => ({ id: `p${i}`, sport: 'spt_course', date_start: `${jour(SEMAINES[i], 2)}T08:00:00`, duration: { value: min * 60 } }));
  const lu = await lireLuAuDepart('coach-1', 'usr_invente', LUNDI);
  // Restent les 4 dernières normales : 380, 360, 340 (non écrites) et 310 (écrite, normale).
  assert.equal(lu.volume_min, Math.round((380 + 360 + 340 + 310) / 4));
});

test('281 : une note « Repos » sans texte pour chaque jour sans séance de course ni renfo, rangée sous le jour', () => {
  const code = readFileSync(`${RACINE}lib/app/coaching.ts`, 'utf8');
  const debut = code.indexOf('export function notesDeRepos');
  const corps = code.slice(debut, code.indexOf('\n}\n', debut) + 2).replace(/: Record<string, unknown>|: string\[\] = \[\]|\): JourTraduit\[\]| as \{[^}]*\}\[\]/g, (m) => (m.startsWith(': string') ? ' = []' : m.startsWith(')') ? ')' : ''));
  const notesDeRepos = new Function(`${corps.replace('export ', '')}; return notesDeRepos;`)();
  const semaine = { numero: 9, jours: [{ jour: 'lundi', date: '2026-11-30', seance: null, renfo: null }, { jour: 'mardi', date: '2026-12-01', seance: { id: 'S9-mardi' } },
    { jour: 'jeudi', date: '2026-12-03', seance: null, renfo: { id: 'r' } }, { jour: 'dimanche', date: '2026-12-06', seance: null }] };
  assert.deepEqual(notesDeRepos(semaine), ['lundi', 'dimanche'].map((j) => ({ id: `S9-${j}`, nolio: null, note: { name: 'Repos', note_type: 'rest', color: '#9E9E9E', date_start: j === 'lundi' ? '2026-11-30' : '2026-12-06' } })));
  assert.deepEqual(notesDeRepos(semaine, ['S9-lundi', 'S9-dimanche']), []);
  assert.ok(code.includes('...notesDeRepos(semaine, lu.seances.map((s) => s.id))'));
});

test('282 : la consigne mise en forme passe aussi à la réécriture d’une séance ; sans elle, le texte comme avant', async () => {
  const { corpsPatch } = await import(`${RACINE}lib/app/trameNolio.ts`);
  const corps = { sport: 's', name: 'Seuil', date_start: '2026-12-01', description: 'Pourquoi', description_html: '<p><b>Pourquoi</b></p>' };
  const html = corpsPatch(corps, 'seance');
  assert.equal(html.description_html, '<p><b>Pourquoi</b></p>');
  assert.ok(!('description' in html));
  assert.equal(corpsPatch({ ...corps, description_html: undefined }, 'seance').description, 'Pourquoi');
});

test('282, le filet : une séance refusée avec description_html repart en texte simple, un nombre au journal ; ni sur un conflit, un trop-plein ou une panne de Nolio', async () => {
  const { envoyerAvecRepli } = await import(`${RACINE}lib/app/trameNolio.ts`);
  const journal = [];
  const warn = console.warn;
  console.warn = (m) => journal.push(m);
  try {
    const corps = { name: 'Seuil', description: 'Pourquoi', description_html: '<p>Pourquoi</p>' };
    const envois = [];
    const r = await envoyerAvecRepli(corps, async (c) => { envois.push(c); return { statut: c.description_html ? 400 : 201 }; });
    assert.equal(r.statut, 201);
    assert.deepEqual(envois[1], { name: 'Seuil', description: 'Pourquoi' });
    // Jamais les deux ensemble (Nolio refuse quand les textes diffèrent) ; sans `description` (moteur à venir), le texte simple vient de la mise en forme.
    assert.deepEqual(envois[0], { name: 'Seuil', description_html: '<p>Pourquoi</p>' });
    const seule = [];
    await envoyerAvecRepli({ name: 'Seuil', description_html: '<p><b>Pourquoi</b> : tenir l&#39;allure</p><ul><li>2 &amp; 3</li></ul>' }, async (c) => { seule.push(c); return { statut: c.description_html ? 400 : 201 }; });
    assert.deepEqual(seule[1], { name: 'Seuil', description: 'Pourquoi : tenir l\'allure\n- 2 & 3' });
    assert.match(journal[0], /^description_html refusée : \d+$/);
    for (const statut of [200, 201, 409, 429, 500]) {
      const n = [];
      await envoyerAvecRepli(corps, async (c) => { n.push(c); return { statut }; });
      assert.equal(n.length, 1, String(statut));
    }
    const sans = [];
    await envoyerAvecRepli({ name: 'x', description: 'y' }, async (c) => { sans.push(c); return { statut: 400 }; });
    assert.equal(sans.length, 1, 'sans mise en forme, rien à rejouer');
  } finally {
    console.warn = warn;
  }
  const coaching = readFileSync(`${RACINE}lib/app/coaching.ts`, 'utf8');
  assert.ok(coaching.includes("envoyerAvecRepli(corps, (c) => appelNolio('POST', CHEMINS[genre]"), 'à la création');
  assert.ok(coaching.includes('envoyerAvecRepli(voulu, (c) => appelNolio(\'PATCH\''), 'à la réécriture');
});
