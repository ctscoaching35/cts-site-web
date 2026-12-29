/**
 * Le « monde » des tests de l'envoi d'un plan acheté : une base en mémoire et un FAUX Nolio (les pannes se règlent dans
 * globalThis.__envoi.pannes), à la place de Supabase, de Nolio, de l'écriture et des incidents. Aucun réseau.
 */
export const monde = () => globalThis.__envoi;
export function nouveauMonde(tables = {}) {
  return (globalThis.__envoi = { tables: { plans: [], nolio_envois: [], profils_gratuits: [], ...structuredClone(tables) },
    appels: [], nolio: { 'planned/trainings/': [], 'planned/notes/': [], 'planned/cycles/': [], 'planned/competitions/': [] },
    pannes: [], alertes: [], rangements: 0, suite: 0 });
}

// ─── La base ──────────────────────────────────────────────────────────────
const CLES = { nolio_envois: ['plan_id', 'semaine'], plans_coaching: ['plan_id'] };
function requete(nom) {
  const t = () => (monde().tables[nom] ??= []);
  const filtres = [];
  let action = 'select'; let v = null; let une = false;
  const jouer = () => {
    const cles = CLES[nom] ?? ['id'];
    const meme = (a, b) => cles.every((c) => a[c] === b[c]);
    let r = t().filter((l) => filtres.every((f) => f(l)));
    if (action === 'insert') {
      if (t().some((l) => meme(l, v))) return { data: null, error: { code: '23505', message: 'doublon' } };
      t().push(structuredClone(v)); r = [v];
    } else if (action === 'upsert') {
      const deja = t().find((l) => meme(l, v));
      if (deja) Object.assign(deja, structuredClone(v)); else t().push(structuredClone(v));
      r = [v];
    } else if (action === 'update') r.forEach((l) => Object.assign(l, structuredClone(v)));
    else if (action === 'delete') monde().tables[nom] = t().filter((l) => !r.includes(l));
    return { data: structuredClone(une ? r[0] ?? null : r), error: null };
  };
  const q = {
    select: () => q, eq: (c, x) => { filtres.push((l) => l[c] === x); return q; }, gte: (c, x) => { filtres.push((l) => l[c] >= x); return q; },
    in: (c, x) => { filtres.push((l) => x.includes(l[c])); return q; }, neq: (c, x) => { filtres.push((l) => l[c] !== x); return q; },
    limit: () => q,
    insert: (x) => { action = 'insert'; v = x; return q; }, upsert: (x) => { action = 'upsert'; v = x; return q; },
    update: (x) => { action = 'update'; v = x; return q; }, delete: () => { action = 'delete'; return q; },
    maybeSingle: () => { une = true; return q; }, then: (ok, ko) => Promise.resolve(jouer()).then(ok, ko),
  };
  return q;
}
export const clientService = () => ({ from: requete });

// ─── Le faux Nolio ────────────────────────────────────────────────────────
export async function appelNolio(methode, chemin, corps, entetes = {}) {
  const m = monde();
  const [route, params] = chemin.split('?');
  m.appels.push({ methode, chemin: route, params: params ?? '', corps: corps && structuredClone(corps), entetes });
  const i = m.pannes.findIndex((p) => p.si(methode, route, corps));
  if (i >= 0) {
    const panne = m.pannes[i];
    if (!panne.toujours) m.pannes.splice(i, 1);
    if (panne.cree) creerDans(route, corps);
    if (panne.jette) throw new Error('Nolio n’a pas répondu en 15 s');
    return { statut: panne.statut, corps: { error: { code: panne.code ?? 'x' } } };
  }
  if (methode === 'POST' && m.nolio[route]) return { statut: 201, corps: creerDans(route, corps) };
  const un = /^(planned\/trainings\/)([^/]+)\/$/.exec(route);
  if (un) {
    const x = m.nolio[un[1]].find((y) => y.id === un[2]);
    if (!x) return { statut: 404, corps: null };
    if (methode === 'PATCH') {
      if (entetes['If-Match'] && entetes['If-Match'] !== x.revision) return { statut: 409, corps: null };
      Object.assign(x, structuredClone(corps), { revision: `r${++m.suite}` });
    }
    return { statut: 200, corps: structuredClone(x) };
  }
  if (methode === 'GET' && route.startsWith('settings/zones')) {
    const zones = (n) => Array.from({ length: n }, (_, i) => ({ id: `z${i}`, order: i + 1 }));
    return { statut: 200, corps: [['heartrate', 5], ['pace', 6]].map(([f, n]) => ({ id: f, stream: f, stream_type: f, is_active: true, sports: [], zones: zones(n) })) };
  }
  if (methode === 'PATCH' && route.startsWith('settings/zones')) return { statut: 200, corps: {} };
  if (methode === 'GET' && route === 'metrics/values/') return { statut: 200, corps: { data: [] } };
  return { statut: 201, corps: { id: `x${++m.suite}` } };
}
function creerDans(route, corps) {
  const m = monde();
  const x = { ...structuredClone(corps), id: `n${++m.suite}`, revision: `r${m.suite}` };
  delete x.athletes;
  m.nolio[route]?.push(x);
  return structuredClone(x);
}
export async function listeNolio(chemin) {
  const m = monde();
  const [route, params] = chemin.split('?');
  m.appels.push({ methode: 'GET', chemin: route, params: params ?? '' });
  if (route === 'library/exercises/') return [{ id: 'exo1', name: '90/90', scope: 'perso' }];
  const p = new URLSearchParams(params);
  return structuredClone((m.nolio[route] ?? []).filter((x) => {
    const d = String(x.date_start).slice(0, 10);
    return d >= (p.get('date_from') ?? d) && d <= (p.get('date_to') ?? d);
  }));
}
export const moiNolio = async () => ({ id: 'usr_coach', name: 'Coach' });
export const refusNolio = (r, quoi) => `Nolio a refusé ${quoi} (${r.statut}).`;

export const compteDuCoach = async () => 'coach';
// Comme lib/app/ecriture.ts : ne retire que les identifiants posés ; rend ce qui n'a pas pu partir.
export async function retirerDeNolio(_planId, { ecrit }) {
  const m = monde();
  if (m.retraitEnEchec) return [m.retraitEnEchec];
  const poses = new Set(ecrit.envois.flatMap((e) => e.seances).map((x) => x.nolio_id).filter(Boolean));
  for (const k of Object.keys(m.nolio)) m.nolio[k] = m.nolio[k].filter((x) => !poses.has(x.id));
  return [];
}
export const prevenirCoach = async (sujet, texte, coachId) => { (monde().mails ??= []).push({ sujet, texte, coachId }); };
export const rangerAcheteurVendu = async () => { monde().rangements += 1; };
export const signalerIncidentAchat = async (cle, sujet, texte) => {
  if (!monde().alertes.some((a) => a.cle === cle)) monde().alertes.push({ cle, sujet, texte });
};
export const reperesDeBase = async () => ({ zones: { tableau: { lignes: [{}, {}, {}, {}, {}, {}] }, recoupement: null }, effort: {} });
