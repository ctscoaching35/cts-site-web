/** La partie pure des courses de l'app d'un coaché (lib/app/coursesDeSonApp.ts), testée sans base. */
import type { CourseNolio } from './coursesNolio';

type Ligne = { id: unknown; nom: unknown; course_date: unknown; distance_km?: unknown; dplus_m?: unknown; principale?: unknown; inscription?: unknown };

export const ID_COURSE_APP = /^app_[0-9a-f-]{36}$/;

export const enCourse = (l: Ligne): CourseNolio => ({
  id: `app_${String(l.id)}`, nom: String(l.nom).trim() || 'Course', date: String(l.course_date).slice(0, 10),
  distance_km: l.distance_km == null ? null : Number(l.distance_km), dplus_m: l.dplus_m == null ? null : Number(l.dplus_m),
  dmoins_m: null, chrono: null, type: l.principale ? 'a' : 'b', origine: 'app',
});

// Les courses à venir (« pas pris » écartées), de la plus proche à la plus lointaine. jour : aujourd'hui à Paris, AAAA-MM-JJ.
export function coursesAVenirDeLApp(lignes: Ligne[], jour: string): CourseNolio[] {
  return lignes.filter((l) => String(l.course_date).slice(0, 10) >= jour && l.inscription !== 'paspris')
    .map(enCourse).sort((x, y) => x.date.localeCompare(y.date));
}

// Une ligne à la date d'un objectif déjà posé, même sous un autre nom, est cette course : elle n'est pas proposée comme une
// nouvelle (14/12/2026, puis 26/12/2026 : « je ne veux pas de doublon »).
export function sansSesObjectifs(app: CourseNolio[], objectifs: { nom: unknown; date: unknown }[]) {
  const poses = new Set(objectifs.map((o) => String(o.date).slice(0, 10)));
  return app.filter((c) => !poses.has(c.date));
}

// Une course déjà dans Nolio à la même date n'est pas proposée deux fois : celle de Nolio reste.
export const sansCellesDeNolio = (app: CourseNolio[], nolio: CourseNolio[]) => {
  const dates = new Set(nolio.map((c) => c.date));
  return app.filter((c) => !dates.has(c.date));
};

