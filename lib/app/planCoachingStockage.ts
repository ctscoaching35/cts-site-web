/**
 * OÙ VIT LE PLAN D'UN COACHING (22/12) : dans la table `plans_coaching` (migration du 22/12/2026), une ligne par objectif, JAMAIS sur la ligne `plans`
 * de l'objectif : celle-ci est lue par l'app du coaché (son objectif, sa course, sa fiche de course, sa saison) et ne change pas quand le coach génère un plan.
 * Seuls ce module, planCoaching.ts et planCoachingEnvoi.ts touchent à la table ; aucun passage automatique ne la lit (scripts/test-plan-coaching-protection.mjs).
 */
import { clientService } from './supabase';
import type { DonneesCoaching } from './planCoachingDonnees';

export const TABLE_PLANS_COACHING = 'plans_coaching';
export const MIGRATION_A_PASSER = 'La table du plan de coaching n’existe pas encore : colle la migration supabase/migrations/20261222100000_plans_coaching.sql dans l’éditeur SQL de Supabase, puis réessaie.';

/** La table est absente (migration non passée) : PostgREST (PGRST205/PGRST200), Postgres (42P01) ou son message. */
export function tableAbsente(e: { code?: string; message?: string } | null | undefined): boolean {
  if (!e) return false;
  return ['42P01', 'PGRST205', 'PGRST200'].includes(String(e.code ?? '')) || /plans_coaching/.test(String(e.message ?? '')) && /does not exist|schema cache|not find|introuvable/i.test(String(e.message ?? ''));
}

/** Le plan de coaching de cet objectif, ou null (aucun, ou migration pas encore passée). Toute autre erreur est levée : jamais prendre une panne pour « aucun plan ». */
export async function lirePlanDeCoaching(planId: string): Promise<DonneesCoaching | null> {
  const { data, error } = await clientService().from(TABLE_PLANS_COACHING).select('donnees').eq('plan_id', planId).maybeSingle();
  if (error) {
    if (tableAbsente(error)) return null;
    throw new Error(`plans_coaching : ${error.message}`);
  }
  const d = data?.donnees as DonneesCoaching | null | undefined;
  return d && typeof d === 'object' ? d : null;
}

/** Garde (crée ou remplace) le plan de coaching de l'objectif. Aucune écriture sur la ligne `plans`. */
export async function garderLePlanDeCoaching(planId: string, donnees: DonneesCoaching): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await clientService().from(TABLE_PLANS_COACHING)
    .upsert({ plan_id: planId, donnees, mis_a_jour_le: new Date().toISOString() }, { onConflict: 'plan_id' });
  if (!error) return { ok: true };
  if (tableAbsente(error)) return { ok: false, message: MIGRATION_A_PASSER };
  throw new Error(`plans_coaching : ${error.message}`);
}

/** Les objectifs qui ont un plan de coaching : le drapeau « rien ne s'écrit automatiquement dans leur Nolio » (plansALaMain). Vide sans la table. */
export async function objectifsAvecUnPlanDeCoaching(): Promise<Set<string>> {
  const { data, error } = await clientService().from(TABLE_PLANS_COACHING).select('plan_id');
  if (error) {
    if (tableAbsente(error)) return new Set();
    throw new Error(`plans_coaching : ${error.message}`);
  }
  return new Set((data ?? []).map((l: { plan_id: unknown }) => String(l.plan_id)));
}

/** Les plans de coaching dont l'envoi a commencé : ceux que le report des corrections du moteur regarde. */
export async function plansDeCoachingEnvoyes(): Promise<{ planId: string; donnees: DonneesCoaching }[]> {
  const { data, error } = await clientService().from(TABLE_PLANS_COACHING).select('plan_id, donnees');
  if (error) {
    if (tableAbsente(error)) return [];
    throw new Error(`plans_coaching : ${error.message}`);
  }
  return (data ?? []).map((l: { plan_id: unknown; donnees: unknown }) => ({ planId: String(l.plan_id), donnees: l.donnees as DonneesCoaching }))
    .filter((l) => Boolean(l.donnees?.envoi?.etat));
}

/** Les mêmes, pour une page : l'état de plusieurs objectifs d'un coup. Sans la table, rien (tolérant : une page ne tombe pas). */
export async function plansDeCoachingDe(planIds: string[]): Promise<Map<string, DonneesCoaching>> {
  if (!planIds.length) return new Map();
  const { data, error } = await clientService().from(TABLE_PLANS_COACHING).select('plan_id, donnees').in('plan_id', planIds);
  if (error) return new Map();
  return new Map((data ?? []).map((l: { plan_id: unknown; donnees: unknown }) => [String(l.plan_id), l.donnees as DonneesCoaching]));
}
