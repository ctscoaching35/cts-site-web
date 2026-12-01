/**
 * Les courses qu'un compte gratuit peut choisir comme objectif de sa demande de coaching (lot 2) : ses dossiers de course
 * (courses_gratuites, toutes, comme avant) et les courses à venir de son calendrier (courses_saison), sans doublon. Le
 * formulaire et le contrôle côté serveur lisent la même liste. Sans la table du calendrier : les dossiers seuls.
 */
import { clientServeur } from './supabase';

export type CourseChoisissable = { id: string; nom: string; date: string | null; distance_km: number | null; dplus_m: number | null };
type Dossier = { id: unknown; nom: unknown; course_date?: string | null; distance_km?: number | string | null; dplus_m?: number | null };
type DuCalendrier = Dossier & { inscription?: string | null; dossier_id?: string | null };

const lue = (c: Dossier): CourseChoisissable => ({
  id: String(c.id), nom: String(c.nom), date: c.course_date ?? null,
  distance_km: c.distance_km == null ? null : Number(c.distance_km), dplus_m: c.dplus_m ?? null,
});
// La même course : la même date et le même nom, aux majuscules, accents et espaces près.
const cle = (c: CourseChoisissable) => `${c.date}|${c.nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()}`;

// jour : aujourd'hui à Paris. « Pas pris » et les courses passées du calendrier ne se proposent pas.
export function reunirLesCourses(dossiers: Dossier[], calendrier: DuCalendrier[], jour: string): CourseChoisissable[] {
  const courses = dossiers.map(lue);
  const prises = new Set(courses.map(cle));
  const dossiersConnus = new Set(courses.map((c) => c.id));
  for (const ligne of calendrier) {
    const c = lue(ligne);
    if (!c.date || c.date < jour || ligne.inscription === 'paspris') continue;
    if (prises.has(cle(c)) || (ligne.dossier_id && dossiersConnus.has(ligne.dossier_id))) continue;
    prises.add(cle(c));
    courses.push(c);
  }
  // Par date, les courses sans date à la fin.
  return courses.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
}

export async function coursesPourCoaching(compteId: string): Promise<CourseChoisissable[]> {
  const supabase = await clientServeur();
  const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const [dossiers, calendrier] = await Promise.all([
    supabase.from('courses_gratuites').select('id, nom, course_date, distance_km, dplus_m').eq('compte_id', compteId)
      .order('course_date', { ascending: true, nullsFirst: false }),
    supabase.from('courses_saison').select('id, nom, course_date, distance_km, dplus_m, inscription, dossier_id').eq('compte_id', compteId),
  ]);
  if (calendrier.error) console.error('Calendrier illisible (migration courses_saison ?) :', calendrier.error.message);
  return reunirLesCourses(dossiers.data ?? [], calendrier.error ? [] : calendrier.data ?? [], jour);
}
