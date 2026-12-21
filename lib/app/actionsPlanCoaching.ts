'use server';
/**
 * LES TROIS GESTES DU COACH POUR LE PLAN D'UN COACHING (732, 733, 739), la porte que l'écran appelle : préparer (le questionnaire prérempli, ce qui manque,
 * la SL minimale), générer (le moteur écrit, le plan est gardé, rien dans Nolio), envoyer (au clic, dans le Nolio du coaché). Chacun revérifie que le compte
 * connecté est le coach de l'objectif (lib/app/planCoaching.ts, objectifDuCoach). Jamais appelés par un passage automatique (740).
 */
import { revalidatePath } from 'next/cache';
import { coachConnecte } from './nolio';
import { envoyerLePlanDeCoaching, type EnvoiDuPlanCoaching } from './planCoachingEnvoi';
import { genererLePlanDeCoaching, preparerLePlanDeCoaching, type Echec, type FormulairePlanCoaching, type PlanGenere } from './planCoaching';
import type { SaisieDuCoach } from './planCoachingMoteur';
import { estPlanDeDemonstration, REFUS_DEMONSTRATION } from './demonstrationPorte';

const coachId = async () => (await coachConnecte())?.compteId ?? null;
const rafraichir = (planId: string) => { revalidatePath(`/app/coach/plan/${planId}`); revalidatePath('/app/coach'); };

export async function preparerLePlan(planId: string, saisie: SaisieDuCoach = {}): Promise<FormulairePlanCoaching | Echec> {
  try {
    return await preparerLePlanDeCoaching({ coachId: await coachId(), planId, saisie });
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Le formulaire n’a pas pu être préparé.' };
  }
}

export async function genererLePlan(planId: string, saisie: SaisieDuCoach): Promise<PlanGenere | Echec> {
  if (estPlanDeDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  try {
    const r = await genererLePlanDeCoaching({ coachId: await coachId(), planId, saisie });
    if (r.ok) rafraichir(planId);
    return r;
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Le plan n’a pas pu être écrit.' };
  }
}

/** Le clic « Envoyer dans Nolio » ; relancé tant que `aReprendre` est vrai (le même appel, il ne pose que ce qui manque). */
export async function envoyerLePlan(planId: string): Promise<EnvoiDuPlanCoaching> {
  if (estPlanDeDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION, poses: 0, fini: false, aReprendre: false };
  try {
    const r = await envoyerLePlanDeCoaching({ coachId: await coachId(), planId });
    rafraichir(planId);
    return r;
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'L’envoi n’a pas abouti.', poses: 0, fini: false, aReprendre: true };
  }
}
