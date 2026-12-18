/**
 * LA STRATÉGIE GARDÉE POUR LA COURSE D'UN PLAN ACHETÉ (707) : celle de la fiche de course que l'acheteur a à la date de sa
 * course (la dernière touchée), dans la forme que le moteur lit à l'écriture et à la mise à jour. null : rien de gardé.
 */
import { strategiePourLeMoteur } from './strategieMoteur';
import { lireStrategie } from './strategiePure';
import { clientService } from './supabase';

export async function strategieDuVendu(compteId: string, dateCourse: string): Promise<Record<string, unknown> | null> {
  const { data, error } = await clientService().from('courses_gratuites').select('strategie, maj_le')
    .eq('compte_id', compteId).eq('course_date', dateCourse);
  if (error) throw new Error(`courses_gratuites : ${error.message}`);
  const derniere = (data ?? []).filter((l) => l.strategie)
    .sort((a, b) => String(b.maj_le ?? '').localeCompare(String(a.maj_le ?? '')))[0];
  const s = lireStrategie(derniere?.strategie);
  const m = strategiePourLeMoteur(s);
  if (!s || !m) return null;
  return Object.fromEntries(Object.entries({
    niveau: s.entrees.niveau || 'int', intestin: m.intestin, sodium_mg_l: m.sodium_mg_l, boisson_ml_h: m.boisson_ml_h,
    cafeine_mg: m.cafeine_mg, cafeine_moment: m.cafeine_moment,
  }).filter(([, v]) => v !== null));
}
