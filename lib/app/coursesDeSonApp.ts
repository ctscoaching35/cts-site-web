/**
 * Les courses qu'un coaché pose dans le calendrier de son app (courses_saison), proposées au coach comme celles de Nolio
 * (décision du coach du 07/12/2026 : « elles doivent me remonter en proposer » ; « proposer, tu valides » : rien ne se crée
 * sans lui). Même forme que les compétitions de Nolio (CourseNolio) pour partager la liste, le bouton et le formulaire ;
 * l'identifiant porte « app_ ». Côté serveur seulement ; sans la table du calendrier, aucune course.
 */
import type { CourseNolio } from './coursesNolio';
import { clientService } from './supabase';
import { coursesAVenirDeLApp, enCourse, ID_COURSE_APP, sansCellesDeNolio, sansSesObjectifs } from './coursesDeSonAppPur';

export { coursesAVenirDeLApp, sansCellesDeNolio, ID_COURSE_APP };

const SELECTION = 'id, nom, course_date, distance_km, dplus_m, principale, inscription';
const aujourdhui = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

export async function coursesDeSonApp(compteId: string): Promise<CourseNolio[]> {
  const { data, error } = await clientService().from('courses_saison').select(SELECTION).eq('compte_id', compteId);
  if (error) { console.error('Courses de son app illisibles :', error.message); return []; }
  return sansSesObjectifs(coursesAVenirDeLApp(data ?? [], aujourdhui()), await objectifsDuCompte(compteId));
}

// Les courses que son coaching connaît déjà : les plans de ses fiches.
export async function objectifsDuCompte(compteId: string): Promise<{ nom: unknown; date: unknown }[]> {
  const service = clientService();
  const { data: fiches } = await service.from('athletes_coaches').select('id').eq('compte_id', compteId);
  if (!fiches?.length) return [];
  const { data } = await service.from('coaching').select('plans(course_nom, course_date)').in('athlete_id', fiches.map((f) => f.id));
  return (data ?? []).flatMap((l) => [l.plans].flat()).filter(Boolean).map((p) => ({ nom: (p as { course_nom: unknown }).course_nom, date: (p as { course_date: unknown }).course_date }));
}

// Une course, pour préremplir Nouvel objectif : celle du compte de la fiche seulement.
export async function courseDeSonApp(compteId: string, id: string): Promise<CourseNolio | null> {
  if (!ID_COURSE_APP.test(id)) return null;
  const { data } = await clientService().from('courses_saison').select(SELECTION).eq('compte_id', compteId).eq('id', id.slice(4)).maybeSingle();
  return data ? enCourse(data) : null;
}
