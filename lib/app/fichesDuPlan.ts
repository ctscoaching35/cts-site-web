/**
 * Ce que la page d'une course d'un PLAN lit (21/12/2026) : le niveau du questionnaire et les stratégies gardées, la place
 * dans la préparation, les fiches des courses de préparation. Une seule lecture pour les deux endroits où cette page
 * s'affiche : /app/plan/course (l'acheteur, le coaché) et, pour un coaché, la page de la course dans son calendrier.
 * Côté serveur seulement. En démonstration, rien ne vient de la base.
 */
import type { FichePrep } from '@/components/app/FichePreparation';
import { lien, type Contexte } from './contexte';
import { placeDansLaPreparation } from './coursePlan';
import { datesDesFiches, ficheDeDemonstration, niveauDeDemonstration } from './demonstration';
import { COURSE_OBJECTIF, parametresCalculateur, STRATEGIE_EXEMPLE, strategiesDuPlan } from './strategie';
import type { Strategie } from './strategie';
import { clientService } from './supabase';
import { blocsDuPlan } from './tableau';
import type { DonneesTableau } from './tableauDuPlan';

export type PlaceDansLaPreparation = { bloc: string | null; numero: number; total: number };

// Le niveau du questionnaire (il préremplit le calculateur de nutrition, et c'est l'expérience envoyée au moteur), et les
// stratégies gardées, une par fiche de course (décision coach du 20/10/2026).
export async function niveauEtStrategies(ctx: Contexte): Promise<{ niveau: string; strategies: Record<string, Strategie> }> {
  if (ctx.demonstration) {
    return { niveau: String(await niveauDeDemonstration(ctx) ?? ''), strategies: ctx.exemple ? { [COURSE_OBJECTIF]: STRATEGIE_EXEMPLE } : {} };
  }
  const [{ data: q }, strategies] = await Promise.all([
    clientService().from('plans').select('intake').eq('id', ctx.cle).maybeSingle(), strategiesDuPlan(ctx.cle),
  ]);
  return { niveau: String(((q?.intake ?? {}) as Record<string, unknown>).niveau ?? ''), strategies };
}

// Le calculateur de nutrition, prérempli pour une course (COURSE_OBJECTIF, ou la date d'une course de préparation).
export const calculateurDeLaCourse = (ctx: Contexte, temps: string, niveau: string, strategie: Strategie | null, cle: string) =>
  lien('/app/calculateurs/calculateur-nutrition', ctx, parametresCalculateur(temps, niveau, strategie, cle));

// Où il en est dans sa préparation (le module « Dans ta préparation ») : rien pour un programme à la main, sans trame du moteur.
export function placeDeLObjectif(ctx: Contexte, d: DonneesTableau | null): PlaceDansLaPreparation | null {
  if (ctx.aLaMain || !d) return null;
  const depuis = ctx.coache ? d.debut ?? null : null;
  const semaine = placeDansLaPreparation(d.trame, ctx.jour, depuis);
  if (!semaine) return null;
  const depuisMontagne = ctx.coache ? d.debut ?? null : ctx.plan.course.rejoint?.lundi ?? null;
  return { ...semaine, bloc: blocsDuPlan(d.trame, ctx.plan, ctx.jour, depuisMontagne).find((b) => b.moment === 'encours')?.nom ?? null };
}

// Les fiches des courses de préparation (PO3), par date. En démonstration, celle que le moteur a faite pour l'exemple (?prepa=1).
export async function fichesDePreparationDuPlan(ctx: Contexte): Promise<Record<string, FichePrep>> {
  if (ctx.demonstration) {
    const fiches: Record<string, FichePrep> = {};
    for (const date of await datesDesFiches(ctx)) {
      const f = await ficheDeDemonstration(ctx, date);
      if (f) fiches[date] = f;
    }
    return fiches;
  }
  const { data, error } = await clientService().from('plans').select('fiches_preparation').eq('id', ctx.cle).maybeSingle();
  if (error) return {};
  return (data as { fiches_preparation?: Record<string, FichePrep> } | null)?.fiches_preparation ?? {};
}
