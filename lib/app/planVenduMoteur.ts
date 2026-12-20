/**
 * Les appels au moteur d'un plan acheté, côté serveur (le code X-CTS-Cle ne part jamais au navigateur) : la page
 * « Ton plan » (/v1/plan-vendu/resume), l'écriture du plan (/v1/plan-vendu) et sa nutrition (707). Sans état, sans autre dépendance.
 */
import { DELAI_MOTEUR_MS } from '@/lib/apercu';
import { API_URL } from '@/lib/plan';
import { enTetesMoteur } from './cleMoteur';

// L'écriture projette le plan entier, et le moteur peut devoir se réveiller.
const DELAI_ECRITURE_MS = 90_000;

async function appeler(route: string, questionnaire: Record<string, unknown>, dateAchat: string, delai: number) {
  const r = await fetch(`${API_URL}${route}`, {
    method: 'POST',
    headers: enTetesMoteur({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ questionnaire, date_achat: dateAchat }),
    cache: 'no-store',
    signal: AbortSignal.timeout(delai),
  });
  return { statut: r.status, corps: (await r.json().catch(() => null)) as Record<string, unknown> | null };
}

/** Le `ton_plan` tel que le moteur le rend ; refus : le message du moteur ; une erreur sinon. */
export async function resumeDuPlanVendu(questionnaire: Record<string, unknown>, dateAchat: string): Promise<{ tonPlan: unknown } | { refus: string }> {
  const { statut, corps } = await appeler('/v1/plan-vendu/resume', questionnaire, dateAchat, DELAI_MOTEUR_MS);
  if (statut === 422) return { refus: messageDuRefus(corps) };
  const tonPlan = (corps?.resume as { ton_plan?: unknown } | undefined)?.ton_plan;
  if (statut !== 200 || !tonPlan) throw new Error(`/v1/plan-vendu/resume : ${statut}`);
  return { tonPlan };
}

export async function ecrireAuMoteur(questionnaire: Record<string, unknown>, dateAchat: string):
  Promise<{ plan: Record<string, unknown>; version: string | null } | { refus: string }> {
  const { statut, corps } = await appeler('/v1/plan-vendu', questionnaire, dateAchat, DELAI_ECRITURE_MS);
  if (statut === 422) return { refus: messageDuRefus(corps) };
  if (statut !== 200 || !corps?.plan) throw new Error(`/v1/plan-vendu : ${statut}`);
  return { plan: corps.plan as Record<string, unknown>, version: typeof corps.version_moteur === 'string' ? corps.version_moteur : null };
}

/** Les sorties longues dont le texte change avec la stratégie gardée (707) ; `plan` : celui de /v1/plan-vendu, tel quel. */
export async function nutritionAuMoteur(plan: unknown, strategie: Record<string, unknown>, aPartirDu: string) {
  const r = await fetch(`${API_URL}/v1/plan-vendu/nutrition`, {
    method: 'POST',
    headers: enTetesMoteur({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ plan, strategie, a_partir_du: aPartirDu }),
    cache: 'no-store',
    signal: AbortSignal.timeout(DELAI_ECRITURE_MS),
  });
  const corps = (await r.json().catch(() => null)) as { seances?: unknown } | null;
  if (r.status !== 200 || !Array.isArray(corps?.seances)) throw new Error(`/v1/plan-vendu/nutrition : ${r.status}`);
  return corps.seances as { id: string; date: string; texte: string; glucides_g_h: unknown; sans_test?: Record<string, string>; nolio: Record<string, unknown> }[];
}

const messageDuRefus = (corps: Record<string, unknown> | null) =>
  (Array.isArray(corps?.refus) ? (corps.refus as { message?: unknown }[]).map((r) => String(r.message ?? '')).join(' ') : '') || 'refus sans message';
