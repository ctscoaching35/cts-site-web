/**
 * LE PLAN VENDU, AVANT L'ACHAT : POST /v1/plan-vendu/resume, côté serveur seulement (le code X-CTS-Cle ne part jamais au
 * navigateur, lib/app/cleMoteur.ts). Le questionnaire est celui des neuf écrans (lot 2) ; aucune identité ne part.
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
