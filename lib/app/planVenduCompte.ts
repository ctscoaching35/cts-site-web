/**
 * Les plans achetés d'un compte (l'onglet « Plan » de l'acheteur). Ils ne sont pas dans plansDuCompte() : l'acheteur garde
 * l'app gratuite entière, plus sa page « Ton plan ».
 */
import { SCHEMA_VENDU, tempsDeVerifier, type DonneesVendu } from './planVenduDonnees';
import { clientServeur, supabaseConfigure } from './supabase';

export type PlanAchete = { id: string; course_date: string; donnees: DonneesVendu; intake: Record<string, unknown> };

async function compteConnecte() {
  if (!supabaseConfigure()) return null;
  const supabase = await clientServeur();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ? supabase : null;
}

// Au moindre doute (pas de session, lecture en échec), non : l'app d'avant.
export async function aUnPlanAchete(): Promise<boolean> {
  try {
    const supabase = await compteConnecte();
    if (!supabase) return false;
    const { data } = await supabase.from('plans').select('id').eq('schema', SCHEMA_VENDU).limit(1);
    return Boolean(data?.length);
  } catch (e) {
    console.error('Plan acheté illisible :', e instanceof Error ? e.message : e);
    return false;
  }
}

/** Le plan acheté à montrer : celui qu'il a choisi sur cet appareil (le dernier acheté), sinon celui de la prochaine course. */
export function choisirPlanAchete(plans: PlanAchete[], voulu: string | undefined, aUnAutrePlan: boolean, aujourdhui: string): PlanAchete | null {
  const choisi = plans.find((p) => p.id === voulu);
  // Un plan dont la course est passée n'est pas gardé par le cookie quand un plan à venir existe (comme contexte.ts).
  if (choisi && (choisi.course_date >= aujourdhui || !plans.some((p) => p.course_date >= aujourdhui))) return choisi;
  if (aUnAutrePlan || !plans.length) return null;
  const tries = [...plans].sort((a, b) => a.course_date.localeCompare(b.course_date));
  return tries.find((p) => p.course_date >= aujourdhui) ?? tries[tries.length - 1];
}

// aUnAutrePlan : le compte porte un plan à lui d'une autre sorte (plansDuCompte), montré par défaut.
export async function planAcheteAffiche(voulu: string | undefined, aUnAutrePlan: () => Promise<boolean>, aujourdhui: string): Promise<PlanAchete | null> {
  const supabase = await compteConnecte();
  if (!supabase) return null;
  const { data, error } = await supabase.from('plans').select('id, course_date, donnees, intake').eq('schema', SCHEMA_VENDU);
  if (error) throw new Error(`Plan acheté illisible : ${error.message}`);
  const plans = (data ?? []) as PlanAchete[];
  return plans.length ? choisirPlanAchete(plans, voulu, plans.some((p) => p.id === voulu) ? false : await aUnAutrePlan(), aujourdhui) : null;
}

export async function planAcheteDuCompte(planId: string): Promise<PlanAchete | null> {
  const supabase = await compteConnecte();
  if (!supabase) return null;
  const { data } = await supabase.from('plans').select('id, course_date, donnees, intake').eq('schema', SCHEMA_VENDU).eq('id', planId).maybeSingle();
  return (data as PlanAchete | null) ?? null;
}

// L'accueil de l'acheteur, en une lecture : le plan dont les réponses sont à vérifier (le rappel, 444) et celui que sa page
// « Ton plan » ouvre (la carte, lib/app/carteTonPlanPur.ts). Au moindre doute, rien.
export async function plansDeLAccueil(voulu: string | undefined, jour: string): Promise<{ aVerifier: PlanAchete | null; affiche: PlanAchete | null }> {
  try {
    const supabase = await compteConnecte();
    if (!supabase) return { aVerifier: null, affiche: null };
    const { data, error } = await supabase.from('plans').select('id, course_date, donnees, intake').eq('schema', SCHEMA_VENDU);
    if (error) throw new Error(error.message);
    const plans = (data ?? []) as PlanAchete[];
    return {
      aVerifier: plans.find((p) => !p.donnees.vendu.reponses_validees && tempsDeVerifier(p.donnees, jour)) ?? null,
      affiche: choisirPlanAchete(plans, voulu, false, jour),
    };
  } catch (e) {
    console.error('Plans de l’accueil illisibles :', e instanceof Error ? e.message : e);
    return { aVerifier: null, affiche: null };
  }
}
