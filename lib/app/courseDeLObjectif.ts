// Aucun réseau, aucune base : ce que « Modifier ma course » vérifie et change dans la ligne du plan (scripts/test-course-objectif.mjs).
/**
 * MODIFIER LA COURSE DE L'OBJECTIF MAJEUR EN COURS (étape 7, lot 2a, décision du coach du 02/12/2026) : en coaching seulement, le coaché change lui-même, sans validation, le nom,
 * la date, la distance, le D+, le D− et le chrono visé de son objectif ; son coach le peut aussi sur un objectif déjà démarré. Règle du moteur (pilote Moteur, 02/12) : les nouvelles
 * valeurs partent à la prochaine écriture avec le MÊME `entree` et le MÊME `etat` ; rien ne repart de zéro. Ici, seule la course change, partout où le site la lit pour l'envoi
 * (les colonnes `course_nom` et `course_date`, `intake`, `parametres.champs`, `donnees.course`) ; `entree`, l'état, `demarre_le`, `depart_prevu` et les courses de préparation ne bougent pas.
 * La trace de la modification : `parametres.course_modifiee = { le, par }` (sans migration).
 */

export type ParCourse = 'athlete' | 'coach';
export type CourseModifiee = { le: string; par: ParCourse };
// La course telle que le site la garde (des textes, comme le questionnaire les envoie).
export type CourseLue = { nom: string; date: string; distance_km: string; dplus_m: string; dmoins_m: string; temps_cible: string; format: string };
export type SaisieCourse = { nom?: string; date?: string; distance_km?: string; dplus_m?: string; dmoins_m?: string; temps_cible?: string };
export type AutreMajeure = { nom: string; date: string };

const texte = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const nombre = (v: string) => Number(v.replace(',', '.').trim());
const memeNombre = (a: string, b: string) => a.trim() !== '' && b.trim() !== '' && nombre(a) === nombre(b);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ajouterJours = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const jourMois = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

// Le lundi qui vient, strictement après `aujourdhui` (un lundi donne le suivant : la semaine en cours est déjà écrite).
export function lundiQuiVient(aujourdhui: string): string {
  const jour = new Date(`${aujourdhui}T12:00:00Z`).getUTCDay();
  return ajouterJours(aujourdhui, ((8 - jour) % 7) || 7);
}

// Les formats de la route (R10, R21, R42) : leur distance est celle du format, sans D+ (lib/plan.ts, FORMATS_ROUTE).
export const estUneRouteDeFormat = (format: string) => /^R\d+$/.test(format);

// La course de la ligne du plan : `parametres.champs` l'emporte sur `intake` (comme le moteur et la carte du coach la lisent), les colonnes pour le nom et la date.
export function courseDuPlan(p: { course_nom?: unknown; course_date?: unknown; intake?: unknown; parametres?: unknown }): CourseLue {
  const champs = { ...((p.intake ?? {}) as Record<string, unknown>), ...((((p.parametres ?? {}) as { champs?: Record<string, unknown> }).champs) ?? {}) };
  return {
    nom: texte(champs.course_nom) || texte(p.course_nom), date: texte(champs.date_course) || texte(p.course_date),
    distance_km: texte(champs.distance_km), dplus_m: texte(champs.dplus_m), dmoins_m: texte(champs.dmoins_m), temps_cible: texte(champs.temps_cible), format: texte(champs.format),
  };
}

// « 5h30 », « 5:30 », « 18h » : des heures ; null illisible.
function heures(brut: string): number | null {
  const m = /^\s*(\d{1,2})\s*[h:]\s*(\d{0,2})\s*$/i.exec(brut);
  if (!m) return null;
  const min = Number(m[2] || 0);
  return min < 60 ? Number(m[1]) + min / 60 : null;
}

/**
 * Ce que la saisie donne, lu et vérifié ; le format reste celui d'avant (il se recalcule à part, d'après la distance : formatDepuisDistance, avec /v1/config).
 * Un champ vide garde sa valeur ; un D− vide qui suivait le D+ le suit encore. Sur route, la distance et le dénivelé sont ceux du format.
 */
export function lireLaSaisie(s: SaisieCourse, avant: CourseLue, par: ParCourse): { course: CourseLue } | { message: string } {
  const ta = par === 'athlete' ? 'ta' : 'sa';
  const route = estUneRouteDeFormat(avant.format);
  const nom = texte(s.nom).trim().slice(0, 80) || avant.nom;
  const date = texte(s.date).trim() || avant.date;
  if (!ISO.test(date)) return { message: 'Choisis une date.' };
  const distance = route ? avant.distance_km : texte(s.distance_km).trim() || avant.distance_km;
  const dplus = route ? avant.dplus_m : texte(s.dplus_m).trim() || avant.dplus_m;
  if (!route) {
    const d = nombre(distance);
    const p = nombre(dplus || '0');
    if (!(d > 0 && d <= 200) || !(p >= 0 && p <= 15000)) return { message: `Je ne comprends pas la distance ou le D+ de ${ta} course.` };
  }
  const dmoinsSaisi = texte(s.dmoins_m).trim();
  let dmoins = avant.dmoins_m;
  if (route) { /* celui du format */ } else if (dmoinsSaisi) {
    const m = nombre(dmoinsSaisi);
    if (!(m >= 0 && m <= 15000)) return { message: `Je ne comprends pas le D− de ${ta} course.` };
    dmoins = dmoinsSaisi.replace(',', '.');
  } else if (!avant.dmoins_m || memeNombre(avant.dmoins_m, avant.dplus_m)) dmoins = dplus;
  const chronoSaisi = texte(s.temps_cible).trim();
  let temps = avant.temps_cible;
  if (chronoSaisi) {
    const h = heures(chronoSaisi);
    if (h === null || h < 0.25 || h > 48) return { message: 'Je ne comprends pas le chrono visé : par exemple 5h30.' };
    // Le même temps écrit autrement garde son écriture.
    if (heures(avant.temps_cible) !== h) temps = `${Math.floor(h)}h${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  }
  return { course: { nom, date, distance_km: distance.replace(',', '.'), dplus_m: dplus.replace(',', '.'), dmoins_m: dmoins, temps_cible: temps, format: avant.format } };
}

// La distance a-t-elle changé (son format se relit alors) ?
export const distanceChangee = (avant: CourseLue, apres: CourseLue) => !estUneRouteDeFormat(avant.format) && !memeNombre(avant.distance_km, apres.distance_km);

/**
 * Les garde-fous de la course (après ceux de la personne, du plan acheté et de la version du moteur) ; un message court, ou null.
 * `secondaires` : ses courses de préparation ; `autres` : ses autres objectifs majeurs (pas les saisons de fond).
 */
export function refusDeLaCourse({ par, avant, apres, aujourdhui, secondaires, autres }: {
  par: ParCourse; avant: CourseLue; apres: CourseLue; aujourdhui: string; secondaires: { nom?: string; date: string }[]; autres: AutreMajeure[];
}): string | null {
  const tu = par === 'athlete';
  if (avant.date < aujourdhui) return tu ? 'Ta course est passée : elle ne se modifie plus.' : 'Sa course est passée : elle ne se modifie plus.';
  if (apres.date !== avant.date && apres.date < lundiQuiVient(aujourdhui)) {
    return tu ? 'Ta course doit tomber à partir de lundi prochain : la semaine en cours est déjà préparée.' : 'Sa course doit tomber à partir de lundi prochain : la semaine en cours est déjà préparée.';
  }
  const apresElle = secondaires.filter((c) => c.date >= apres.date).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (apresElle) {
    return `Modifie ou retire d’abord ${tu ? 'ta' : 'sa'} course de préparation « ${apresElle.nom || 'sans nom'} » du ${jourMois(apresElle.date)} : elle tomberait après l’objectif.`;
  }
  // Une autre majeure croisée ou rejointe : l'enchaînement de deux objectifs (lot 2b) n'est pas encore pris en charge.
  const croisee = autres.find((x) => x.date === apres.date || (x.date < apres.date) !== (x.date < avant.date));
  if (croisee) {
    return `Cette date croise ${tu ? 'ton' : 'son'} autre objectif « ${croisee.nom} » du ${jourMois(croisee.date)} : ce cas n’est pas encore pris en charge.`;
  }
  return null;
}

// « 5 juin 2027 », « 1er mars 2027 » (la forme de `donnees.course.date_lettres`).
export function dateEnLettres(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/^1 /, '1er ');
}

/**
 * La ligne du plan avec la nouvelle course : les colonnes, `intake`, `parametres.champs` (ce que le moteur lit), `donnees.course` (ce que l'app et l'écriture lisent : sa date, sa
 * distance, son chrono) et la trace. Tout le reste est repris tel quel : `entree`, `course_precedente`, `lu`, la trace GPX, les courses de préparation, la saison, les autres clés.
 * `formatClair` : le nom du nouveau format (/v1/config), seulement quand le format change.
 */
export function avecLaNouvelleCourse(ligne: { intake?: unknown; parametres?: unknown; donnees?: unknown }, c: CourseLue, trace: CourseModifiee, formatClair?: string) {
  const champsCourse = {
    course_nom: c.nom, date_course: c.date, distance_km: c.distance_km, dplus_m: c.dplus_m, dmoins_m: c.dmoins_m, temps_cible: c.temps_cible, format: c.format,
  };
  const parametres = (ligne.parametres ?? {}) as Record<string, unknown>;
  const donnees = (ligne.donnees ?? null) as Record<string, unknown> | null;
  const avant = ((donnees?.course ?? {}) as Record<string, unknown>);
  const km = nombre(c.distance_km);
  const dplus = nombre(c.dplus_m || '0');
  const dmoins = c.dmoins_m ? nombre(c.dmoins_m) : dplus;
  const course = {
    ...avant, nom: c.nom, date: c.date, date_lettres: dateEnLettres(c.date), distance_km: km, dplus_m: dplus, dmoins_m: dmoins,
    ...(c.dmoins_m ? { dmoins_estime: false } : {}),
    densite_mkm: km > 0 ? dplus / km : avant.densite_mkm, temps_cible: c.temps_cible, format: c.format,
    ...(formatClair && c.format !== avant.format ? { format_clair: formatClair } : {}),
  };
  return {
    course_nom: c.nom, course_date: c.date,
    intake: { ...((ligne.intake ?? {}) as Record<string, unknown>), ...champsCourse },
    parametres: { ...parametres, champs: { ...((parametres.champs ?? {}) as Record<string, unknown>), ...champsCourse }, course_modifiee: trace },
    donnees: donnees ? { ...donnees, course } : donnees,
  };
}

// Ce que la carte du coach dit à côté de la course : « modifiée par lui le 03/12 », « modifiée par toi le 03/12 » ; vide sans trace lisible.
export function texteCourseModifiee(m: unknown): string {
  const t = (m ?? null) as Partial<CourseModifiee> | null;
  if (!t || (t.par !== 'athlete' && t.par !== 'coach') || typeof t.le !== 'string') return '';
  const d = new Date(t.le);
  if (Number.isNaN(d.getTime())) return '';
  const jour = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit' }).format(d);
  return `modifiée ${t.par === 'athlete' ? 'par lui' : 'par toi'} le ${jour}`;
}
