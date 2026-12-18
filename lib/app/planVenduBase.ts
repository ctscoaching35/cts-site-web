/**
 * Changer une partie de `donnees.vendu` en relisant la ligne : l'envoi, le passage, la revérification et l'arrêt écrivent
 * la même colonne, et aucun ne doit effacer ce qu'un autre vient d'y poser. Côté serveur seulement.
 */
import type { DonneesVendu, Vendu } from './planVenduDonnees';
import { clientService } from './supabase';

export async function majVendu(planId: string, patch: Partial<Vendu>, colonnes: Record<string, unknown> = {}): Promise<DonneesVendu> {
  const service = clientService();
  const { data, error } = await service.from('plans').select('donnees').eq('id', planId).maybeSingle();
  if (error || !data) throw new Error(`plans : ${error?.message ?? 'plan introuvable'}`);
  const lues = data.donnees as DonneesVendu;
  const donnees = { ...lues, vendu: { ...lues.vendu, ...patch } };
  const { error: e } = await service.from('plans').update({ donnees, ...colonnes }).eq('id', planId);
  if (e) throw new Error(`plans : ${e.message}`);
  return donnees;
}
