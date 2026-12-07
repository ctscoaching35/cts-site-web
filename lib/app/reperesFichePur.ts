/**
 * La règle du pont entre l'app d'un coaché et sa fiche (07/12/2026), en fonctions pures (testées, sans base) : la valeur la plus récente
 * l'emporte (24/10/2026). Voir reperesDeLaFiche.ts pour les accès à la base.
 */
import type { TestsGratuits } from './profilGratuit';

export type ReperesFiche = {
  vc_ms: number | null; d_prime_m: number | null; fc_seuil1: number | null; v_seuil1_ms: number | null; fc_seuil2: number | null;
  reperes_sources: Record<string, { le?: string; source?: string }>;
};

const r3 = (x: number) => Math.round(x * 1000) / 1000;
export const num = (x: unknown) => (x === null || x === undefined || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
const dateDe = (f: ReperesFiche, cle: string) => f.reperes_sources?.[cle]?.le ?? '';
const SANS_EFFORT = { duree_s: 0, distance_m: 0 };

// Ce qui s'affiche : les tests du compte, une valeur de la fiche l'emportant si elle est plus récente (ou si le compte n'a rien).
export function testsAvecLaFiche(tests: TestsGratuits, f: ReperesFiche | null): TestsGratuits {
  if (!f) return tests;
  const sortie: TestsGratuits = { ...tests };
  const vc = num(f.vc_ms);
  if (vc !== null && (!tests.vc || (dateDe(f, 'vc_ms') > (tests.vc.le ?? '') && Math.abs(r3(vc) - r3(tests.vc.vc_ms)) > 1e-6)))
    sortie.vc = { efforts: tests.vc?.efforts ?? [SANS_EFFORT, SANS_EFFORT], vc_ms: vc, d_prime_m: num(f.d_prime_m) ?? tests.vc?.d_prime_m ?? 0, le: dateDe(f, 'vc_ms') };
  const fc1 = num(f.fc_seuil1);
  if (fc1 !== null && (!tests.parole || (dateDe(f, 'fc_seuil1') > (tests.parole.le ?? '') && fc1 !== tests.parole.fc_seuil1)))
    sortie.parole = { fc_seuil1: fc1, v_seuil1_ms: num(f.v_seuil1_ms) ?? tests.parole?.v_seuil1_ms ?? null, le: dateDe(f, 'fc_seuil1') };
  const fc2 = num(f.fc_seuil2);
  if (fc2 !== null && (!tests.fc2 || (dateDe(f, 'fc_seuil2') > (tests.fc2.le ?? '') && fc2 !== tests.fc2.fc_seuil2)))
    sortie.fc2 = { fc_seuil2: fc2, le: dateDe(f, 'fc_seuil2') };
  return sortie;
}

export type Cle = 'parole' | 'vitesse_critique' | 'fc_seuil2';
// Ce qui s'écrit dans la fiche : les valeurs d'un test plus récentes que celles de la fiche, et différentes d'elles.
export function changementsPourLaFiche(tests: TestsGratuits, f: ReperesFiche): {
  maj: Record<string, unknown>; sources: Record<string, { le: string; source: 'athlete' }>; lus: [Cle, Record<string, unknown>][];
} {
  const maj: Record<string, unknown> = {};
  const sources: Record<string, { le: string; source: 'athlete' }> = {};
  const lus: [Cle, Record<string, unknown>][] = [];
  const plusRecent = (cle: string, le: string) => !dateDe(f, cle) || le >= dateDe(f, cle);
  const v = tests.vc;
  if (v && v.le && plusRecent('vc_ms', v.le) && (num(f.vc_ms) === null || Math.abs(r3(v.vc_ms) - r3(Number(f.vc_ms))) > 1e-6 || Math.round(v.d_prime_m) !== num(f.d_prime_m))) {
    Object.assign(maj, { vc_ms: r3(v.vc_ms), d_prime_m: Math.round(v.d_prime_m) });
    sources.vc_ms = { le: v.le, source: 'athlete' };
    lus.push(['vitesse_critique', { vc_ms: maj.vc_ms, d_prime_m: maj.d_prime_m, le: v.le }]);
  }
  const p = tests.parole;
  if (p && p.le && plusRecent('fc_seuil1', p.le) && (num(f.fc_seuil1) !== p.fc_seuil1 || (p.v_seuil1_ms !== null && num(f.v_seuil1_ms) !== r3(p.v_seuil1_ms)))) {
    Object.assign(maj, { fc_seuil1: p.fc_seuil1, v_seuil1_ms: p.v_seuil1_ms === null ? null : r3(p.v_seuil1_ms) });
    sources.fc_seuil1 = { le: p.le, source: 'athlete' };
    lus.push(['parole', { fc_seuil1: p.fc_seuil1, v_seuil1_ms: maj.v_seuil1_ms }]);
  }
  const c = tests.fc2;
  if (c && c.le && plusRecent('fc_seuil2', c.le) && num(f.fc_seuil2) !== c.fc_seuil2) {
    maj.fc_seuil2 = c.fc_seuil2;
    sources.fc_seuil2 = { le: c.le, source: 'athlete' };
    lus.push(['fc_seuil2', { fc_seuil2: c.fc_seuil2 }]);
  }
  return { maj, sources, lus };
}

