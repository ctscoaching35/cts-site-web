/**
 * LE PLAN VENDU, AVANT L'ACHAT : POST /v1/plan-vendu/resume, côté serveur seulement (le code X-CTS-Cle ne part jamais au
 * navigateur, lib/app/cleMoteur.ts). Le questionnaire est celui des neuf écrans (components/plan/QuestionnairePlan.tsx) ; aucune identité ne part.
 * Rend la page « Ton plan » (lib/tonPlan.ts), les refus du moteur ({code, champ, message}), ou « indisponible » (réseau,
 * délai, réponse illisible) : jamais une erreur jetée.
 */
import { retirerIdentite, DELAI_MOTEUR_MS } from '@/lib/apercu';
import { enTetesMoteur } from '@/lib/app/cleMoteur';
import { API_URL } from '@/lib/plan';
import { lireTonPlan, type VueTonPlan } from '@/lib/tonPlan';

export type RefusPlan = { code: string; champ: string; message: string };
export type ResultatResume =
  | { type: 'ok'; plan: VueTonPlan }
  | { type: 'refus'; refus: RefusPlan[] }
  | { type: 'indisponible' };

const INDISPONIBLE: ResultatResume = { type: 'indisponible' };

export function classerResume(statut: number, corps: unknown): ResultatResume {
  const c = corps && typeof corps === 'object' ? (corps as { resume?: { ton_plan?: unknown }; refus?: unknown }) : null;
  if (statut === 422) {
    const refus = (Array.isArray(c?.refus) ? c.refus : [c]).filter((r): r is RefusPlan =>
      Boolean(r) && typeof r.code === 'string' && typeof r.champ === 'string' && typeof r.message === 'string');
    return refus.length ? { type: 'refus', refus } : INDISPONIBLE;
  }
  const plan = statut === 200 ? lireTonPlan(c?.resume?.ton_plan) : null;
  return plan ? { type: 'ok', plan } : INDISPONIBLE;
}

export async function lireResumePlanVendu(questionnaire: Record<string, unknown>, dateAchat: string): Promise<ResultatResume> {
  try {
    const r = await fetch(`${API_URL}/v1/plan-vendu/resume`, {
      method: 'POST',
      headers: enTetesMoteur({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ questionnaire: retirerIdentite(questionnaire), date_achat: dateAchat }),
      cache: 'no-store',
      signal: AbortSignal.timeout(DELAI_MOTEUR_MS),
    });
    return classerResume(r.status, await r.json().catch(() => null));
  } catch {
    return INDISPONIBLE;
  }
}

/**
 * Les quatre positions de la sortie longue de départ (516) : POST /v1/plan-vendu/positions, côté serveur aussi. Les
 * durées sont en minutes ; `depart_min` vide : la position ne s'écrit pas, le site la grise.
 */
// `entree` : plan pris en cours de route (800), la sortie longue de sa 1ʳᵉ semaine reçue.
export type PositionSL = { depart: number | null; plusLongue: number | null; entree?: number };
export type ResultatPositions =
  | { type: 'ok'; positions: PositionSL[] }
  | { type: 'refus'; refus: RefusPlan[] }
  | { type: 'indisponible' };

const minutes = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

export function classerPositions(statut: number, corps: unknown): ResultatPositions {
  if (statut === 422) {
    const r = classerResume(422, corps);
    return r.type === 'refus' ? r : { type: 'indisponible' };
  }
  const liste = corps && typeof corps === 'object' ? (corps as { positions?: unknown }).positions : null;
  if (statut !== 200 || !Array.isArray(liste) || liste.length !== 4) return { type: 'indisponible' };
  const positions = liste.map((p) => {
    const o = (p && typeof p === 'object' ? p : {}) as { depart_min?: unknown; sl_plus_longue_min?: unknown; sl_entree_min?: unknown };
    const entree = minutes(o.sl_entree_min);
    const depart = minutes(o.depart_min);
    const plusLongue = minutes(o.sl_plus_longue_min);
    return depart !== null && plusLongue !== null ? { depart, plusLongue, ...(entree !== null ? { entree } : {}) } : { depart: null, plusLongue: null };
  });
  // Quatre positions vides : rien à choisir, ce n'est pas une réponse.
  return positions.some((p) => p.depart !== null) ? { type: 'ok', positions } : { type: 'indisponible' };
}

export async function lirePositionsSL(questionnaire: Record<string, unknown>, dateAchat: string): Promise<ResultatPositions> {
  try {
    const r = await fetch(`${API_URL}/v1/plan-vendu/positions`, {
      method: 'POST',
      headers: enTetesMoteur({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ questionnaire: retirerIdentite(questionnaire), date_achat: dateAchat }),
      cache: 'no-store',
      signal: AbortSignal.timeout(DELAI_MOTEUR_MS),
    });
    return classerPositions(r.status, await r.json().catch(() => null));
  } catch {
    return { type: 'indisponible' };
  }
}
