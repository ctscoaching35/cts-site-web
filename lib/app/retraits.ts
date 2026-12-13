/**
 * Les courses retirées d'un compte (table courses_retirees). Côté serveur seulement ; sans la table, rien n'est caché.
 */
import { clientService } from './supabase';

export type Retiree = { cle: string; nom: string; date: string; le: string };

export async function coursesRetirees(compteId: string): Promise<Retiree[]> {
  const { data, error } = await clientService().from('courses_retirees').select('cle, nom, course_date, retiree_le')
    .eq('compte_id', compteId).order('retiree_le', { ascending: false }).limit(200);
  if (error) {
    console.error('Courses retirées illisibles (migration courses_retirees ?) :', error.message);
    return [];
  }
  return (data ?? []).map((l) => ({ cle: String(l.cle), nom: String(l.nom), date: String(l.course_date), le: String(l.retiree_le) }));
}

export const clesRetirees = async (compteId: string) => new Set((await coursesRetirees(compteId)).map((r) => r.cle));
