/**
 * Les repères de l'app écrits dans les métriques Nolio de l'athlète (décisions coach du 26/10/2026 : le Seuil 2,
 * décision 6, « le site écrit la VC et la FC au seuil 2 dans Nolio » ; le Seuil 1, la FC et la vitesse au seuil 1). Les
 * séances de la bibliothèque CTS visent un pourcentage de ces métriques (CTS_DOCTRINE_SEANCES.md dans le dépôt du
 * moteur) : sans elles, une séance n'affiche ni allure ni FC chez l'athlète.
 *
 * L'inverse de reperesNolio.ts (Nolio vers l'app, chaque nuit) : une valeur de l'app part dans Nolio, datée du jour de
 * son test (sinon du jour), quand Nolio n'a rien, ou une valeur plus ancienne et différente ; jamais par-dessus une
 * valeur de Nolio plus récente, ni par-dessus une valeur du même jour qu'il n'a pas écrite (Nolio l'emporte, et la nuit
 * la ramène dans l'app) ; la sienne du jour se corrige (ecritureDuRepere). Appelée avec les
 * zones (zonesNolio.ecrireZonesNolio) : aux mêmes moments, repère enregistré, test lu, rattrapage de nuit. Côté serveur.
 */
import { appelNolio, refusNolio } from './nolio';
import { DESCRIPTION_REPERE, ecritureDuRepere, type ValeurNolio } from './reperesLus';
import { decalageSeuil1, type Profil } from './zones';
import type { Zones } from './plan';

// Les métriques du compte du coach (lues et créées le 26/10/2026) : la VC est celle du catalogue de Nolio (une
// allure, en secondes par km) ; la FC au seuil 2, la FC au seuil 1 et la vitesse au seuil 1 (en km/h : une métrique
// créée est un nombre, seul un nombre en km/h garde un pourcentage juste) sont les siennes.
type Metrique = { nom: string; item: string; valeur: (p: Profil, zones: Pick<Zones, 'recoupement'> | null | undefined) => number | null;
  le: (p: Profil) => string | null; egal: (a: number, b: number) => boolean };
const METRIQUES: Metrique[] = [
  { nom: 'la vitesse critique', item: 'mti_AUit0R4USmTdyFZ', valeur: (p) => (p.vc_ms ? Math.round(1000 / p.vc_ms) : null),
    le: (p) => p.vc_le, egal: (a, b) => Math.abs(a - b) < 1 },
  { nom: 'la FC au seuil 2', item: 'mti_zBpan6mEubaMh4i', valeur: (p) => p.fc_seuil2, le: (p) => p.fc_seuil2_le,
    egal: (a, b) => Math.round(a) === Math.round(b) },
  { nom: 'la FC au seuil 1', item: 'mti_z68Hn6mEubaMh4i', valeur: (p) => p.fc_seuil1, le: (p) => p.fc_seuil1_le,
    egal: (a, b) => Math.round(a) === Math.round(b) },
  // Le seuil 1 de l'app : le test de la parole recoupé avec la VC, sinon 82 % de la VC (zones.ts, situerSeuil1).
  { nom: 'la vitesse au seuil 1', item: 'mti_TvxB3cSxOqH6Fbk',
    valeur: (p, zones) => (p.vc_ms ? Math.round(p.vc_ms * (0.82 + decalageSeuil1(p, zones) / 100) * 3.6 * 10) / 10 : null),
    le: (p) => p.fc_seuil1_le ?? p.vc_le, egal: (a, b) => Math.abs(a - b) < 0.15 },
];

const aujourdhui = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

// Écrit les repères dans les métriques Nolio d'un athlète. Rend ce qui n'a pas pu s'écrire (pour le coach), [] sinon.
export async function ecrireMetriquesNolio(usr: string, moi: boolean, p: Profil,
  zones: Pick<Zones, 'recoupement'> | null | undefined): Promise<string[]> {
  const qui = moi ? '' : `athlete=${usr}`;
  const jour = aujourdhui();
  const soucis: string[] = [];
  for (const m of METRIQUES) {
    const valeur = m.valeur(p, zones);
    if (valeur === null || !Number.isFinite(valeur)) continue;
    const le = (m.le(p) ?? jour).slice(0, 10);
    const date = le > jour ? jour : le;
    const r = await appelNolio('GET', `metrics/values/?item=${m.item}&limit=1${qui ? `&${qui}` : ''}`);
    if (r.statut !== 200) {
      soucis.push(refusNolio(r, `la lecture de ${m.nom}`));
      continue;
    }
    const derniere = ((r.corps?.data ?? []) as ValeurNolio[])[0];
    const quoi = ecritureDuRepere(derniere, valeur, date, m.egal);
    if (!quoi) continue;
    const e = quoi === 'corriger'
      ? await appelNolio('PATCH', `metrics/values/${derniere!.id}/${qui ? `?${qui}` : ''}`, { value: valeur })
      : await appelNolio('POST', `metrics/values/${qui ? `?${qui}` : ''}`, {
        item: m.item, value: valeur, date_start: date, description: DESCRIPTION_REPERE,
      });
    if (e.statut !== 201 && e.statut !== 200) soucis.push(refusNolio(e, `l'écriture de ${m.nom}`));
  }
  return soucis;
}

// L'ALLURE VISÉE (décision A3 du coach, 27/10/2026) : la vitesse du chrono de son objectif de route, en km/h, que les
// séances d'allure de course de la bibliothèque visent à ± 2 % (cts_bibliotheque, ALLUREVISEE). La métrique, créée par
// l'API le 29/10/2026 avec l'accord du coach. Rien pour un trail : son allure n'a pas de sens.
const ALLURE_VISEE_ITEM = 'mti_7VQyOgBo9OEMRW5';
const DISTANCE_ROUTE_KM: Record<string, number> = { R10: 10, R21: 21.0975, R42: 42.195 };

export function allureViseeKmh(format: string, tempsH: number | null | undefined): number | null {
  const km = DISTANCE_ROUTE_KM[format];
  return km && tempsH && tempsH > 0 ? Math.round((km / tempsH) * 10) / 10 : null;
}

// Écrite datée du jour quand elle change (un chrono revu), jamais en double. Rend ce qui n'a pas pu s'écrire, [] sinon.
export async function ecrireAllureVisee(usr: string, moi: boolean, kmh: number): Promise<string[]> {
  const qui = moi ? '' : `athlete=${usr}`;
  const r = await appelNolio('GET', `metrics/values/?item=${ALLURE_VISEE_ITEM}&limit=1${qui ? `&${qui}` : ''}`);
  if (r.statut !== 200) return [refusNolio(r, 'la lecture de l’allure visée')];
  const derniere = ((r.corps?.data ?? []) as { value?: number | null }[])[0];
  if (derniere?.value !== null && derniere?.value !== undefined && Math.abs(Number(derniere.value) - kmh) < 0.05) return [];
  const e = await appelNolio('POST', `metrics/values/${qui ? `?${qui}` : ''}`, {
    item: ALLURE_VISEE_ITEM, value: kmh, date_start: aujourdhui(), description: 'Allure visée CTS (chrono de l’objectif)',
  });
  return e.statut === 201 || e.statut === 200 ? [] : [refusNolio(e, 'l’écriture de l’allure visée')];
}
