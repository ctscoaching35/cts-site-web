// Le rattrapage des courses saisies dans l'app vers Nolio (14/12/2026) : n'envoie que ce qui manque, ne supprime rien.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const stubs = {
  './coaching': 'export const destinataire = async (usr) => ({ usr, moi: false });',
  './coursesNolio': 'export const coursesDansNolio = async () => [];',
  './coursesDeSonApp': "export const coursesDeSonApp = async () => [{ id: 'app_a' }, { id: 'app_b' }]; export const objectifsDuCompte = async () => [];",
  './nolio': `export const nolioConfigure = () => true; export const refusNolio = () => 'refus';
    export const listeNolio = async (chemin) => (chemin.includes('date_from=2999-05-30') ? [{ id: 'deja' }] : []);
    export const appelNolio = async (verbe, chemin, corps) => { globalThis.appels.push([verbe, corps?.name]); return { statut: 201, corps: { id: 9 } }; };`,
  './supabase': `export const clientService = () => ({ from: (table) => {
      const f = {};
      const q = { select: () => q, eq: (k, v) => { f[k] = v; return q; },
        maybeSingle: async () => ({ data: table === 'courses_saison' ? globalThis.lignes[f.id] : null, error: null }),
        upsert: async () => ({ error: null }),
        then: (ok) => ok({ data: table === 'athletes_coaches' ? [{ nolio_athlete_id: 'usr_x', mode: 'coaching' }] : [] }) };
      return q; } });`,
};
registerHooks({
  resolve(s, c, suite) {
    if (c.parentURL?.endsWith('/courseNolioAthlete.ts')) {
      if (stubs[s]) return { url: `data:text/javascript,${encodeURIComponent(stubs[s])}`, shortCircuit: true };
      if (s.startsWith('./')) return suite(`${s}.ts`, c);
    }
    if (c.parentURL?.endsWith('/courseNolioPur.ts') && s.startsWith('./')) return suite(`${s}.ts`, c);
    if (s === '../temps') return suite('../temps.ts', c);
    return suite(s, c);
  },
});

test('le rattrapage envoie la course absente de Nolio, pas celle qui y est déjà, et ne supprime rien', async () => {
  globalThis.appels = [];
  globalThis.lignes = {
    a: { nom: 'Eco', course_date: '2999-03-20', distance_km: 80, dplus_m: 1200, principale: false },
    b: { nom: 'Maxi', course_date: '2999-05-30', distance_km: 58, dplus_m: 3300, principale: true },
  };
  const { rattraperDansNolio } = await import('../lib/app/courseNolioAthlete.ts');
  await rattraperDansNolio('compte');
  assert.deepEqual(globalThis.appels, [['POST', 'Eco']]);
});
