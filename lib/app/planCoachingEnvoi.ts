/**
 * L'ENVOI DU PLAN D'UN COACHING DANS LE NOLIO DU COACHÉ (739) : sur le clic du coach, jamais depuis un passage automatique (740). C'est l'envoi entier
 * du plan acheté (lib/app/planVenduEnvoi.ts : verrou `vendu:verrou`, une ligne `nolio_envois` par semaine, pose reprenable, une pose sans réponse se cherche
 * dans Nolio avant d'être reposée, jamais un DELETE) lu sur le plan de coaching, avec ces différences : il part du jour de départ du plan (rien du passé) ;
 * l'athlète est celui de la fiche du coaché ; le coaché ne rejoint pas le groupe des acheteurs ; ni la nutrition ni les cibles ne se refont ensuite (les
 * passages qui s'en chargent pour les plans achetés ne lisent pas ce plan). Les séances que le coach a déjà programmées restent : rien ne se supprime.
 *
 * L'envoi n'est lancé que par lib/app/actionsPlanCoaching.ts (le clic) ; planCoachingCorrections.ts lui emprunte son `cadre` pour reporter les
 * corrections du moteur au clic (772, 779) ; aucun passage automatique ne l'importe (scripts/test-plan-coaching-protection.mjs le vérifie).
 */
import { jourParis } from '@/lib/apercu';
import { objectifDuCoach, type LienDeCoaching } from './planCoaching';
import type { DonneesCoaching } from './planCoachingDonnees';
import { lirePlanDeCoaching as lireLePlanGarde, TABLE_PLANS_COACHING } from './planCoachingStockage';
import { BUDGET_ENVOI_MS, envoyerCeQuiManque, metriquesDisponibles, type Cadre, type LignePlanVendu } from './planVenduEnvoi';
import { clientService } from './supabase';

type LigneCoaching = { id: string; compte_id: string; course_date: string; nolio_athlete_id: string | null; donnees: DonneesCoaching };

/** La ligne du plan de coaching, vue comme celle d'un plan acheté (le plan sous `vendu.plan`), avec l'athlète de la fiche ; null si ce n'est pas un plan de coaching. */
async function lirePlanDeCoaching(planId: string): Promise<LignePlanVendu | null> {
  const service = clientService();
  const { data: p, error } = await service.from('plans').select('id, compte_id, course_date, nolio_athlete_id').eq('id', planId).maybeSingle();
  if (error) throw new Error(`plans : ${error.message}`);
  const stocke = p ? await lireLePlanGarde(planId) : null;
  if (!p || !stocke) return null;
  const ligne = { ...p, donnees: stocke } as unknown as LigneCoaching;
  const { data: lien } = await service.from('coaching').select('athlete_id').eq('plan_id', planId).maybeSingle();
  const { data: a } = lien?.athlete_id ? await service.from('athletes_coaches').select('nolio_athlete_id').eq('id', lien.athlete_id).maybeSingle() : { data: null };
  return {
    id: ligne.id, compte_id: ligne.compte_id, course_date: ligne.course_date, nolio_statut: 'coaching',
    nolio_athlete_id: (a?.nolio_athlete_id ?? ligne.nolio_athlete_id ?? null) as string | null,
    donnees: { athlete: { nom: '' }, course: { nom: ligne.donnees.course.nom, date: ligne.donnees.course.date, date_debut_plan: ligne.donnees.date_debut },
      vendu: { plan: ligne.donnees as unknown as Record<string, unknown>, envoi: ligne.donnees.envoi } as unknown as LignePlanVendu['donnees']['vendu'] },
  };
}

export const CADRE_COACHING: Cadre = {
  sujet: 'le plan d’un coaché', libelle: 'Le plan de coaching', inconnu: 'pas un plan de coaching', pasPret: 'pas encore dans l’équipe Nolio',
  lire: lirePlanDeCoaching,
  // Relue avant d'écrire : l'envoi est la seule chose qui change le plan gardé après la génération. La ligne `plans` de l'objectif n'est jamais écrite.
  noter: async (p, envoi) => {
    const service = clientService();
    const { data, error } = await service.from(TABLE_PLANS_COACHING).select('donnees').eq('plan_id', p.id).maybeSingle();
    if (error || !data) throw new Error(`${TABLE_PLANS_COACHING} : ${error?.message ?? 'plan introuvable'}`);
    const { error: e } = await service.from(TABLE_PLANS_COACHING).update({ donnees: { ...(data.donnees as object), envoi }, mis_a_jour_le: new Date().toISOString() }).eq('plan_id', p.id);
    if (e) throw new Error(`${TABLE_PLANS_COACHING} : ${e.message}`);
    p.donnees.vendu.envoi = envoi;
  },
  pret: (p) => Boolean(p.nolio_athlete_id),
  // Les repères du coaché, dans sa fiche : la vitesse critique et la FC au seuil 2.
  dispo: async (p) => {
    const { data: lien } = await clientService().from('coaching').select('athlete_id').eq('plan_id', p.id).maybeSingle();
    const { data: a } = lien?.athlete_id ? await clientService().from('athletes_coaches').select('vc_ms, fc_seuil2').eq('id', lien.athlete_id).maybeSingle() : { data: null };
    return metriquesDisponibles({ vc_ms: (a?.vc_ms ?? null) as number | null, fc_seuil2: (a?.fc_seuil2 ?? null) as number | null });
  },
  // Rien avant le jour de départ du plan (745) ni avant aujourd'hui.
  plancher: (p, aujourdhui) => {
    const d = (p.donnees.vendu.plan as { date_debut?: string } | null)?.date_debut;
    return d && d > aujourdhui ? d : aujourdhui;
  },
  ranger: false,
};

export type EnvoiDuPlanCoaching = { ok: boolean; message: string; poses: number; fini: boolean; aReprendre: boolean };

const COMMENTAIRES: Record<string, { ok: boolean; fini: boolean; aReprendre: boolean; texte: string }> = {
  'envoyé': { ok: true, fini: true, aReprendre: false, texte: 'Le plan est dans le Nolio du coaché.' },
  'envoyé, avec des refus': { ok: false, fini: false, aReprendre: true, texte: 'Le plan est parti, sauf quelques éléments que Nolio a refusés : relance l’envoi pour les réessayer (rien ne se pose en double).' },
  'déjà envoyé': { ok: true, fini: true, aReprendre: false, texte: 'Ce plan est déjà dans le Nolio du coaché.' },
  'envoi déjà en cours': { ok: false, fini: false, aReprendre: false, texte: 'Un envoi est déjà en cours pour ce plan : attends sa fin, puis relance si besoin.' },
  'à reprendre (temps écoulé)': { ok: false, fini: false, aReprendre: true, texte: 'Une partie du plan est partie ; relance l’envoi pour poser la suite (rien ne se pose en double).' },
  'à reprendre (quota Nolio)': { ok: false, fini: false, aReprendre: true, texte: 'Nolio limite les envois pour le moment ; une partie est partie. Relance l’envoi dans quelques minutes.' },
  'arrêté': { ok: false, fini: false, aReprendre: true, texte: 'L’envoi s’est arrêté ; ce qui est parti reste en place. Relance l’envoi (rien ne se pose en double).' },
  'pas encore dans l’équipe Nolio': { ok: false, fini: false, aReprendre: false, texte: 'Ce coaché n’est pas encore dans ton équipe Nolio : rien n’est parti.' },
  'course passée': { ok: false, fini: false, aReprendre: false, texte: 'La course est passée : rien n’est parti.' },
  'pas un plan de coaching': { ok: false, fini: false, aReprendre: false, texte: 'Cet objectif n’a pas de plan de coaching généré : génère-le d’abord.' },
};

/**
 * Le clic « Envoyer dans Nolio » : réservé au coach de l'objectif, seulement pour un plan de coaching généré. Reprenable : relancer ne pose que ce qui manque.
 * Rien ne part si l'athlète n'est pas dans l'équipe Nolio du coach.
 */
export async function envoyerLePlanDeCoaching({ coachId, planId, budgetMs = BUDGET_ENVOI_MS, aujourdhui = jourParis() }:
  { coachId: string | null; planId: string; budgetMs?: number; aujourdhui?: string }): Promise<EnvoiDuPlanCoaching> {
  const acces: LienDeCoaching | { erreur: string } = await objectifDuCoach(planId, coachId);
  if ('erreur' in acces) return { ok: false, message: acces.erreur, poses: 0, fini: false, aReprendre: false };
  const bilan = await envoyerCeQuiManque(planId, budgetMs, aujourdhui, CADRE_COACHING);
  const c = COMMENTAIRES[bilan.quoi] ?? { ok: false, fini: false, aReprendre: false, texte: bilan.quoi };
  return { ok: c.ok, message: bilan.erreur ? `${c.texte} (${bilan.erreur})` : c.texte, poses: bilan.poses ?? 0, fini: c.fini, aReprendre: c.aReprendre };
}
