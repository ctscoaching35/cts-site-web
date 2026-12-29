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
import { REPONSES_MODIFIABLES, reponsesRevues, sansSante, verificationOuverte } from './planVenduDonnees';
import { ecrireAuMoteur, resumeDuPlanVendu } from './planVenduMoteur';

export const VERIFICATION_FERMEE = 'Tes réponses ne se changent plus : ta préparation a commencé.';

export type ResultatVerification = { ok: true; reecrit?: boolean } | { ok: false; message: string; refus?: RefusPlan[] };

const reponsesDe = (p: PlanAchete) => p.donnees.vendu.reponses_validees ?? p.intake;
const memes = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  REPONSES_MODIFIABLES.every((c) => JSON.stringify(a[c] ?? null) === JSON.stringify(b[c] ?? null));

/** `revues` null : « rien n'a changé ». Des réponses changées réécrivent le plan tout de suite (coach, 29/12/2026). */
export async function validerReponsesVendues(plan: PlanAchete, revues: Record<string, unknown> | null, jour = jourParis()): Promise<ResultatVerification> {
  if (!verificationOuverte(plan.donnees, jour)) return { ok: false, message: VERIFICATION_FERMEE };
  const v = plan.donnees.vendu;
  const reponses = sansSante(revues ? reponsesRevues(plan.intake, revues) : reponsesDe(plan));
  if (memes(reponses, reponsesDe(plan))) {
    await majVendu(plan.id, { reponses_validees: reponses });
    return { ok: true };
  }
  try {
    if (!v.plan) {
      // Pas encore écrit : les portes seules ; le passage l'écrira sur ces réponses.
      const r = await resumeDuPlanVendu(reponses, v.date_achat);
      if ('refus' in r) return { ok: false, message: r.refus };
      await majVendu(plan.id, { reponses_validees: reponses, ton_plan: r.tonPlan });
      return { ok: true };
    }
    const strategie = v.nutrition ? JSON.parse(v.nutrition) as Record<string, unknown> : null;
    const r = await ecrireAuMoteur(strategie ? { ...reponses, strategie } : reponses, v.date_achat);
    if ('refus' in r) return { ok: false, message: r.refus };
    await majVendu(plan.id, { reponses_validees: reponses, plan: r.plan, ton_plan: r.plan.ton_plan ?? v.ton_plan,
      version_moteur: r.version, remplacer: new Date().toISOString() }, { version_moteur: r.version });
  } catch (e) {
    console.error(`Revérification du plan ${plan.id} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: MOTEUR_MUET };
  }
  return { ok: true, reecrit: true };
}

// Les quatre positions de sa course et de sa formule, au jour où son plan s'écrit.
export async function positionsDuPlanVendu(plan: PlanAchete): Promise<ResultatPositions> {
  const { date_course, distance_km, dplus_m, temps_cible, duree_mois } = plan.intake;
  return lirePositionsSL({ date_course, distance_km, dplus_m, temps_cible, duree_mois }, plan.donnees.vendu.date_achat);
}
