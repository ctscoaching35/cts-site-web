'use server';
/**
 * Les deux gestes de la revérification (444), pour le compte connecté seulement : le plan se lit avec ses droits (les
 * règles de la base ne lui montrent que les siens), puis lib/app/planVenduVerification.ts fait le reste.
 */
import { revalidatePath } from 'next/cache';
import type { ResultatPositions } from '@/lib/planVendu';
import { planAcheteDuCompte } from './planVenduCompte';
import { positionsDuPlanVendu, validerReponsesVendues, VERIFICATION_FERMEE, type ResultatVerification } from './planVenduVerification';

export async function validerReponses(planId: string, revues: Record<string, unknown> | null): Promise<ResultatVerification> {
  try {
    const plan = await planAcheteDuCompte(planId);
    if (!plan) return { ok: false, message: VERIFICATION_FERMEE };
    const r = await validerReponsesVendues(plan, revues);
    if (r.ok) revalidatePath('/app', 'layout');
    return r;
  } catch (e) {
    console.error(`Revérification du plan ${planId} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: 'Ta réponse n’a pas pu être enregistrée : réessaie dans un moment.' };
  }
}

export async function positionsAVerifier(planId: string): Promise<ResultatPositions> {
  const plan = await planAcheteDuCompte(planId).catch(() => null);
  return plan ? positionsDuPlanVendu(plan) : { type: 'indisponible' };
}
