/**
 * LE DOSSIER UNIQUE DE L'ATHLÈTE, étape 2 (décision du coach du 02/12/2026) : toute écriture d'un champ du dossier sur la fiche
 * (`athletes_coaches`) passe par la fonction SQL `modifier_dossier`, qui change le champ ET le trace dans `dossier_historique`,
 * d'un seul geste. Rien n'est tracé si la valeur ne change pas. La fonction est réservée au service_role : on l'appelle avec
 * `clientService()`. Les colonnes qui ne sont pas des champs du dossier (nom, programmation, questionnaires…) s'écrivent comme avant.
 *
 * Un appel par champ. Le profil : toujours le champ « profil » en entier (la fonction refuse « profil.<clé> » sur un profil vide).
 */
import type { SupabaseClient } from '@supabase/supabase-js';

export type ParDossier = 'athlete' | 'coach' | 'dimanche' | 'nolio' | 'demande' | 'site' | 'reprise';
export type ErreurDossier = { message: string } | null;

// Les colonnes de la fiche que la fonction accepte (le profil entier compris).
export const CHAMPS_DU_DOSSIER = ['profil', 'fc_seuil1', 'fc_seuil2', 'vc_ms', 'd_prime_m', 'v_seuil1_ms',
  'reperes_sources', 'semaine_reponse', 'semaine_forcee', 'notes_coach'] as const;
const CHAMPS = new Set<string>(CHAMPS_DU_DOSSIER);

// D'un objet de colonnes à mettre à jour, la liste (champ, valeur) de celles qui sont des champs du dossier, dans l'ordre ;
// le reste (nom, programmation, questionnaires…) n'en fait pas partie. Une valeur `undefined` est ignorée ; `null` vide le champ.
export function champsDuDossier(colonnes: Record<string, unknown>): [string, unknown][] {
  return Object.entries(colonnes).filter(([cle, valeur]) => CHAMPS.has(cle) && valeur !== undefined);
}

// Un champ : la fonction SQL change et trace. Renvoie `{ error }` comme une écriture ordinaire.
export async function modifierDossier(service: Pick<SupabaseClient, 'rpc'>, athleteId: string, champ: string, valeur: unknown,
  par: ParDossier, compteId?: string | null): Promise<{ error: ErreurDossier }> {
  const { error } = await service.rpc('modifier_dossier', {
    p_athlete: athleteId, p_champ: champ, p_valeur: valeur === undefined ? null : valeur, p_par: par, p_compte: compteId ?? null,
  });
  return { error: error ? { message: error.message } : null };
}

// Plusieurs champs d'un coup : un appel par champ, dans l'ordre, arrêté au premier échec (son erreur est rendue).
export async function modifierLesChamps(service: Pick<SupabaseClient, 'rpc'>, athleteId: string, colonnes: Record<string, unknown>,
  par: ParDossier, compteId?: string | null): Promise<{ error: ErreurDossier }> {
  for (const [champ, valeur] of champsDuDossier(colonnes)) {
    const r = await modifierDossier(service, athleteId, champ, valeur, par, compteId);
    if (r.error) return r;
  }
  return { error: null };
}

// La dernière réponse du dimanche, au format du dossier (`semaine_reponse`) : seules les clés dont on dispose, sans valeur vide.
export type SemaineReponse = {
  le: string; jours?: string[] | null; jour_sl?: string | null; nb_seances?: number | null; fatigue?: boolean;
  arret?: string | null; semaines_arret?: number; reprise_douleur?: string; feu_vert?: string;
};
export function semaineReponse(le: string, d: {
  jours?: string[] | null; jour_sl?: string | null; nb_seances?: number | null; fatigue?: boolean | null; fatigue_oui?: boolean | null;
  arret?: string | null; semaines_arret?: number | null; reprise_douleur?: string | null; feu_vert?: string | null;
}): SemaineReponse {
  const fatigue = d.fatigue ?? d.fatigue_oui;
  const garde = (v: unknown) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);
  const cles: [string, unknown][] = [['jours', d.jours], ['jour_sl', d.jour_sl], ['nb_seances', d.nb_seances], ['fatigue', fatigue],
    ['arret', d.arret], ['semaines_arret', d.semaines_arret], ['reprise_douleur', d.reprise_douleur], ['feu_vert', d.feu_vert]];
  return { le, ...Object.fromEntries(cles.filter(([, v]) => garde(v))) } as SemaineReponse;
}

// L'athlète d'un plan (un coaché : la ligne `coaching`) ; null pour un acheteur ou si la lecture échoue.
export async function athleteDuPlan(service: Pick<SupabaseClient, 'from'>, planId: string): Promise<string | null> {
  try {
    const { data } = await service.from('coaching').select('athlete_id').eq('plan_id', planId).maybeSingle();
    return data?.athlete_id ? String(data.athlete_id) : null;
  } catch { return null; }
}
