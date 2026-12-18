/**
 * LA REVÉRIFICATION DES RÉPONSES AVANT LE DÉBUT (443, 444, 445) : la course, le chrono et la formule verrouillés, les
 * autres réponses repassées au moteur avec la date d'écriture (les mêmes portes, leurs phrases), puis gardées ; le plan
 * s'écrit sur les dernières validées (lib/app/planVenduPassage.ts). La santé n'est ni lue ni gardée. Côté serveur seulement ;
 * l'appelant a lu `plan` avec le compte de l'acheteur.
 */
import { jourParis } from '@/lib/apercu';
import { lirePositionsSL, type RefusPlan, type ResultatPositions } from '@/lib/planVendu';
import { MOTEUR_MUET } from '@/lib/questionnairePlan';
import { majVendu } from './planVenduBase';
import type { PlanAchete } from './planVenduCompte';
import { reponsesRevues, sansSante, verificationOuverte } from './planVenduDonnees';
import { resumeDuPlanVendu } from './planVenduMoteur';

export const VERIFICATION_FERMEE = 'Tes réponses ne se changent plus : ton plan s’écrit, ou il est déjà écrit.';

export type ResultatVerification = { ok: true } | { ok: false; message: string; refus?: RefusPlan[] };

const reponsesDe = (p: PlanAchete) => p.donnees.vendu.reponses_validees ?? p.intake;

/** `revues` null : « rien n'a changé ». */
export async function validerReponsesVendues(plan: PlanAchete, revues: Record<string, unknown> | null, jour = jourParis()): Promise<ResultatVerification> {
  if (!verificationOuverte(plan.donnees, jour)) return { ok: false, message: VERIFICATION_FERMEE };
  const reponses = sansSante(revues ? reponsesRevues(plan.intake, revues) : reponsesDe(plan));
  let tonPlan: unknown;
  try {
    const r = await resumeDuPlanVendu(reponses, plan.donnees.vendu.ecrire_le);
    if ('refus' in r) return { ok: false, message: r.refus };
    tonPlan = r.tonPlan;
  } catch (e) {
    console.error(`Revérification du plan ${plan.id} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: MOTEUR_MUET };
  }
  await majVendu(plan.id, { reponses_validees: reponses, ton_plan: tonPlan });
  return { ok: true };
}

// Les quatre positions de sa course et de sa formule, au jour où son plan s'écrit.
export async function positionsDuPlanVendu(plan: PlanAchete): Promise<ResultatPositions> {
  const { date_course, distance_km, dplus_m, temps_cible, duree_mois } = plan.intake;
  return lirePositionsSL({ date_course, distance_km, dplus_m, temps_cible, duree_mois }, plan.donnees.vendu.ecrire_le);
}
