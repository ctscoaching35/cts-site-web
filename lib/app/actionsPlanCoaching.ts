'use server';
/**
 * LES GESTES DU COACH POUR LE PLAN D'UN COACHING (732, 733, 739), la porte que l'écran appelle : préparer (le questionnaire prérempli, ce qui manque,
 * la SL minimale), générer (le moteur écrit, le plan est gardé, rien dans Nolio), envoyer (au clic, dans le Nolio du coaché). Chacun revérifie que le compte
 * connecté est le coach de l'objectif (lib/app/planCoaching.ts, objectifDuCoach). Jamais appelés par un passage automatique (740).
 * Le quatrième (772) : reporter les corrections du moteur, à partir de lundi ; seul ce clic les porte (779).
 */
import { revalidatePath } from 'next/cache';
import { coachConnecte } from './nolio';
import { corrigerUnPlan } from './planCoachingCorrections';
import { envoyerLePlanDeCoaching, type EnvoiDuPlanCoaching } from './planCoachingEnvoi';
import { courseDeLObjectif, genererLePlanDeCoaching, objectifDuCoach, preparerLePlanDeCoaching, type Echec, type FormulairePlanCoaching, type PlanGenere } from './planCoaching';
import type { SaisieDuCoach } from './planCoachingMoteur';
import { demonstrationCoachOuverte } from './demonstrationCoachPorte';
import { preparerEnDemonstration } from './demonstrationCoachPlan';
import { estPlanDeDemonstration, REFUS_DEMONSTRATION } from './demonstrationPorte';

const coachId = async () => (await coachConnecte())?.compteId ?? null;
// La démonstration de l'espace coach (coachés fictifs, base en mémoire) : ni moteur ni Nolio, rien ne s'enregistre.
const enDemonstration = (planId: string) => estPlanDeDemonstration(planId) || demonstrationCoachOuverte();
const rafraichir = (planId: string) => { revalidatePath(`/app/coach/plan/${planId}`); revalidatePath('/app/coach'); };

export async function preparerLePlan(planId: string, saisie: SaisieDuCoach = {}): Promise<FormulairePlanCoaching | Echec> {
  try {
    if (demonstrationCoachOuverte()) {
      const coach = await coachId();
      return await preparerEnDemonstration<FormulairePlanCoaching, Echec>((s) => preparerLePlanDeCoaching({ coachId: coach, planId, saisie: s as SaisieDuCoach }), saisie);
    }
    return await preparerLePlanDeCoaching({ coachId: await coachId(), planId, saisie });
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Le formulaire n’a pas pu être préparé.' };
  }
}

export async function genererLePlan(planId: string, saisie: SaisieDuCoach): Promise<PlanGenere | Echec> {
  if (enDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  try {
    const coach = await coachConnecte();
    const r = await genererLePlanDeCoaching({ coachId: coach?.compteId ?? null, planId, saisie });
    if (!r.ok || !coach) return r;
    // La course corrigée ici : l'objectif et sa fiche de course suivent (ce que le coaché lit dans son app).
    const { suivreLaCourseCorrigee } = await import('./objectifParLeFormulaire');
    const l = await objectifDuCoach(planId, coach.compteId);
    const avertissement = 'erreur' in l ? null : await suivreLaCourseCorrigee(planId, l.plan, courseDeLObjectif(l.plan), coach, saisie)
      .catch(() => 'Le plan est écrit, mais sa fiche de course n’a pas suivi.');
    rafraichir(planId);
    return { ...r, avertissement };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Le plan n’a pas pu être écrit.' };
  }
}

/** Le clic « Envoyer dans Nolio » ; relancé tant que `aReprendre` est vrai (le même appel, il ne pose que ce qui manque). */
export async function envoyerLePlan(planId: string): Promise<EnvoiDuPlanCoaching> {
  if (enDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION, poses: 0, fini: false, aReprendre: false };
  try {
    const r = await envoyerLePlanDeCoaching({ coachId: await coachId(), planId });
    rafraichir(planId);
    return r;
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'L’envoi n’a pas abouti.', poses: 0, fini: false, aReprendre: true };
  }
}

/** « Reporter les corrections à partir de lundi » : à la demande du coach seulement (planCoachingCorrections.ts). */
export async function refaireAPartirDeLundi(planId: string): Promise<{ ok: boolean; message: string }> {
  if (enDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  try {
    const coach = await coachId();
    if (!coach) return { ok: false, message: 'Réservé au coach de cet objectif.' };
    const r = await corrigerUnPlan({ planId, coachId: coach });
    rafraichir(planId);
    return { ok: r.quoi === 'corrigé' || r.quoi === 'à jour', message: r.message };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Les corrections n’ont pas pu être reportées.' };
  }
}

/** La trace GPX de la course, donnée sur l'écran du plan : le même geste que « Ajouter la trace » (sa fiche de course, et le profil gardé avec l'objectif). Rien dans Nolio. */
export async function donnerLaTraceDuPlan(planId: string, form: FormData): Promise<{ ok: boolean; message: string }> {
  if (enDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  const l = await objectifDuCoach(planId, await coachId());
  if ('erreur' in l) return { ok: false, message: l.erreur };
  const { ajouterTraceObjectif } = await import('./actionsEcriture');
  const fiche = await ajouterTraceObjectif(planId, null, form);
  if (!fiche?.ok) return { ok: false, message: fiche?.message ?? 'Je n’ai pas pu utiliser cette trace : le plan partira de la distance et du D+.' };
  rafraichir(planId);
  return { ok: true, message: 'Trace gardée, sa fiche de course la montre.' };
}
