/** La partie pure des courses partagées entre Nolio et l'app d'un coaché (lib/app/courseNolioAthlete.ts), testée sans base. */
import type { CourseNolio } from './coursesNolio';
import { COURSE_VIDE, type Course } from './saison';

const SPORT_TRAIL = 'spt_YprHS7jgV5vdsz0';
const SPORT_COURSE_A_PIED = 'spt_kNYHjuEzDJRiYCX';

const memeNom = (a: string, b: string) => a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr');

export type LigneAEcrire = { nom: string; course_date: string; distance_km: number | string | null; dplus_m: number | null; principale: boolean | null };

// La compétition que Nolio reçoit. Moins de 10 m de D+ par km : une course à pied ; sinon un trail.
export function competitionDe(l: LigneAEcrire) {
  const km = l.distance_km == null ? null : Number(l.distance_km);
  const route = Boolean(km) && l.dplus_m != null && l.dplus_m / km! < 10;
  return {
    name: l.nom, event: l.nom, date_start: l.course_date.slice(0, 10), sport: route ? SPORT_COURSE_A_PIED : SPORT_TRAIL,
    goal_type: l.principale ? 'a' : 'b',
    ...(km ? { distance: { value: km, unit: 'km' } } : {}), ...(l.dplus_m != null ? { elevation_gain: { value: l.dplus_m, unit: 'm' } } : {}),
  };
}
// Ce qui, en changeant, demande de récrire la compétition.
export const empreinteDe = (l: LigneAEcrire) => JSON.stringify([l.nom, l.course_date.slice(0, 10), l.distance_km == null ? null : Number(l.distance_km), l.dplus_m, Boolean(l.principale)]);

// Les compétitions de Nolio à montrer dans son app : ni celles que l'app y a écrites (sa propre ligne les montre), ni celles
// qu'un objectif ou une préparation montre déjà à cette date, ni celles qu'elle a saisies elle-même sous un autre nom.
// Une ligne au même nom ne porte que son inscription : la course reste une seule (rattacherAuCoaching).
export function coursesDeNolioAMontrer(nolio: CourseNolio[], ecrites: ReadonlySet<string>, connues: Course[], siennes: Course[]): Course[] {
  return nolio.filter((c) => {
    if (ecrites.has(c.id) || connues.some((x) => x.date === c.date)) return false;
    const ceJour = siennes.filter((x) => x.date === c.date && x.source === 'saisie');
    return !ceJour.length || ceJour.some((x) => memeNom(x.nom, c.nom));
  }).map((c) => ({
    ...COURSE_VIDE, cle: `c:nolio:${c.id}`, source: 'coach' as const, nom: c.nom, date: c.date, km: c.distance_km, dplus: c.dplus_m,
    principale: c.type === 'a',
  }));
}
