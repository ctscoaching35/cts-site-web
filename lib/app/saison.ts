import { denivelePossible, lireNombre, lireTempsDeCourse, MESSAGES_TEMPS, MESSAGE_DENIVELE, type CourseSaisie } from '../temps';
/**
 * « TA SAISON » (lot 1 de l'app, maquette validée par le coach le 30/11/2026, « Ligne de saison ») : les courses d'une
 * personne sur un fil, du passé vers les objectifs. Pur : ni Next ni lecture ; le calendrier, les accueils, les actions et
 * les tests le partagent.
 */
export const ETATS = [
  ['avenir', 'Inscriptions à venir', '#E0A12E'],
  ['ouvertes', 'Inscriptions ouvertes', '#17A089'],
  ['tirage', 'Tirage au sort', '#8C86D9'],
  ['attente', 'Liste d’attente', '#E57F4E'],
  ['dossard', 'Dossard obtenu', '#0C6E5F'],
  ['paspris', 'Pas pris', '#A3A1B5'],
] as const;
// Ce que la personne peut choisir (coach, 21/12/2026) : plus de « Tirage au sort », qui se lisait comme une façon d'ouvrir les
// inscriptions. Tirage ou premier arrivé, l'heure d'ouverture se dit dans « Ouverture des inscriptions ». Une course déjà
// rangée en « tirage » garde son état (la base l'accepte) et se lit toujours.
export const ETATS_CHOISIS = ETATS.filter(([cle]) => cle !== 'tirage');
export type Etat = (typeof ETATS)[number][0];
export const estEtat = (v: unknown): v is Etat => ETATS.some(([cle]) => cle === v);

// « À venir » devient « ouvertes » tout seul au jour et à l'heure d'ouverture saisis (coach, 21/12/2026) ; les autres états
// (liste d'attente, dossard, pas pris) restent à l'athlète. Sans date d'ouverture, « à venir » reste. Calculé à la lecture,
// l'état gardé en base ne bouge pas (les alertes d'ouverture lisent la base). `maintenant` : l'instant, en millisecondes.
export function etatAffiche(etat: Etat | null, ouverture: string | null, maintenant = Date.now()): Etat | null {
  if (etat !== 'avenir' || !ouverture) return etat;
  const ouvre = ouverture.length >= 16 ? ouverture.slice(0, 16) : `${ouverture.slice(0, 10)}T00:00`;
  // L'heure de Paris « AAAA-MM-JJTHH:mm » (la même que la base garde : `timestamp without time zone`).
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(maintenant)).map((x) => [x.type, x.value]));
  return ouvre <= `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}` ? 'ouvertes' : etat;
}
export const libelleEtat = (e: Etat) => ETATS.find(([cle]) => cle === e)![1];
export const couleurEtat = (e: Etat) => ETATS.find(([cle]) => cle === e)![2];

export type Course = {
  // 's:<id>' une course du calendrier ; 'd:<id>' un dossier de course pas encore au calendrier ; 'c:<…>' une course connue du
  // coaching, en lecture.
  cle: string;
  source: 'saisie' | 'dossier' | 'coach';
  // L'objectif d'un coaching d'où vient la course : son retrait se signale au coach (13/12/2026).
  plan?: string;
  nom: string; date: string; km: number | null; dplus: number | null;
  principale: boolean; etat: Etat | null; ouverture: string | null; lien: string | null;
  tempsS: number | null; rang: number | null; partants: number | null;
  fiche: string | null; nutrition: string | null;
  // La silhouette du profil (0 à 1), seulement quand une trace réelle la donne ; jamais inventée.
  profil: number[] | null;
  // Ce que dit sa fiche, quand elle existe (le moteur l'a écrit, le site le range) : la page de la course la résume.
  resume?: ResumeFiche | null;
};

export type ResumeFiche = {
  classe: string | null; densite: number | null; temps: string | null; trace: boolean;
  duree: string | null; plat: string | null; cote: string | null; descente: string | null;
  nutrition: { nom: string; valeur: string; sous: string }[] | null;
};

export const COURSE_VIDE: Omit<Course, 'cle' | 'source' | 'nom' | 'date'> = {
  km: null, dplus: null, principale: false, etat: null, ouverture: null, lien: null, tempsS: null, rang: null, partants: null,
  fiche: null, nutrition: null, profil: null,
};

// ─── Les dates ────────────────────────────────────────────────────────────
const midi = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);
export const formate = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options }).format(midi(iso));
export const joursAvant = (date: string, jour: string) => Math.round((midi(date).getTime() - midi(jour).getTime()) / 864e5);
export const dateValide = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(midi(iso).getTime())
  && midi(iso).toISOString().slice(0, 10) === iso;

// ─── Le fil ───────────────────────────────────────────────────────────────
export const trier = (courses: Course[]) => [...courses].sort((a, b) => a.date.localeCompare(b.date) || a.nom.localeCompare(b.nom));
export const estPassee = (c: Course, jour: string) => c.date < jour;
export const aVenir = (courses: Course[], jour: string) => trier(courses).filter((c) => !estPassee(c, jour));
export const passees = (courses: Course[], jour: string) => trier(courses).filter((c) => estPassee(c, jour));
export const courues = (courses: Course[], jour: string) => passees(courses, jour).filter((c) => c.etat !== 'paspris');
// La prochaine course où elle ira (« pas pris » écarté), et la prochaine principale.
export const prochaine = (courses: Course[], jour: string) => aVenir(courses, jour).find((c) => c.etat !== 'paspris') ?? null;
export const prochainePrincipale = (courses: Course[], jour: string) =>
  aVenir(courses, jour).find((c) => c.principale && c.etat !== 'paspris') ?? null;

export function resumeAVenir(courses: Course[], jour: string): string {
  const av = aVenir(courses, jour);
  const princ = av.filter((c) => c.principale).length;
  if (!av.length) return 'Aucune course à venir';
  return `${av.length} course${av.length > 1 ? 's' : ''} à venir${princ ? `, dont ${princ} principale${princ > 1 ? 's' : ''}` : ''}`;
}

// Les douze mois de la frise, à partir de deux mois avant le mois en cours.
export function frise(courses: Course[], jour: string) {
  const d = midi(jour);
  return Array.from({ length: 12 }, (_, i) => {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2 + i, 1, 12)).toISOString().slice(0, 7);
    return {
      mois: m, lettre: formate(`${m}-01`, { month: 'narrow' }), ici: m === jour.slice(0, 7),
      points: trier(courses).filter((c) => c.date.slice(0, 7) === m).map((c) => ({ principale: c.principale, passee: estPassee(c, jour) })),
    };
  });
}

// ─── Les textes ───────────────────────────────────────────────────────────
const NB = ' ';
const nombre = (n: number) => n.toLocaleString('fr-FR');
export function mesure(c: Pick<Course, 'km' | 'dplus'>): string {
  if (!c.km) return 'Distance à préciser';
  return `${nombre(c.km)}${NB}km${c.dplus ? ` · ${nombre(c.dplus)}${NB}m D+` : ''}`;
}
const heure = (iso: string) => {
  const [h, m] = [iso.slice(11, 13), iso.slice(14, 16)];
  return `${Number(h)}${NB}h${m !== '00' ? `${NB}${m}` : ''}`;
};
// La ligne sous l'état d'inscription : l'ouverture, ou le résultat du tirage, quand la date est saisie.
export function texteOuverture(c: Pick<Course, 'etat' | 'ouverture'>): string {
  if (!c.ouverture) return '';
  const j = formate(c.ouverture, { day: 'numeric', month: 'short' });
  if (c.etat === 'avenir') return `ouverture le ${j}${c.ouverture.length >= 16 ? ` à ${heure(c.ouverture)}` : ''}`;
  return c.etat === 'tirage' ? `résultat le ${j}` : '';
}
export function texteTemps(s: number): string {
  const [h, m, sec] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  if (h) return `${h}${NB}h${NB}${String(m).padStart(2, '0')}`;
  return `${m}${NB}min${sec ? `${NB}${String(sec).padStart(2, '0')}` : ''}`;
}
// « Place » : le rang se dit sans genrer la personne.
export const texteRang = (rang: number, partants: number | null) =>
  `${rang === 1 ? '1re place' : `${nombre(rang)}e`}${partants ? ` sur ${nombre(partants)}` : ''}`;

// ─── Ce que la personne saisit ────────────────────────────────────────────
// Un lien : http ou https seulement. null : vide ; false : refusé.
export function lienSur(brut: unknown): string | null | false {
  const t = String(brut ?? '').trim();
  if (!t) return null;
  if (t.length > 500) return false;
  try {
    const u = new URL(t);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : false;
  } catch {
    return false;
  }
}
// Le temps couru, en secondes (lib/temps.ts, la lecture unique). null : vide ; false : illisible ou impossible.
export function lireTempsCourse(brut: unknown, course: CourseSaisie = {}): number | null | false {
  if (!String(brut ?? '').trim()) return null;
  const lu = lireTempsDeCourse(brut, course);
  return lu.ok ? Math.round(lu.secondes) : false;
}

export const OUVERTURE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const ouvertureSure = (v: unknown) => {
  const t = String(v ?? '').slice(0, 16);
  if (!t) return null;
  return OUVERTURE.test(t) && dateValide(t.slice(0, 10)) && Number(t.slice(11, 13)) < 24 && Number(t.slice(14)) < 60 ? t : false;
};
const borne = (v: unknown, min: number, max: number, entier: boolean): number | null | false => {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = lireNombre(v);
  if (n === null || n < min || n > max) return false;
  return entier ? Math.round(n) : Math.round(n * 100) / 100;
};

// Les colonnes de la table courses_saison que la personne écrit.
export type Colonnes = {
  nom?: string; course_date?: string; distance_km?: number | null; dplus_m?: number | null; principale?: boolean;
  inscription?: Etat | null; ouverture_le?: string | null; lien?: string | null; temps_s?: number | null;
  rang?: number | null; partants?: number | null;
};
export type Lu = { ok: true; colonnes: Colonnes } | { ok: false; champ: string; message: string };
const refus = (champ: string, message: string): Lu => ({ ok: false, champ, message });
export const MESSAGES = {
  nom: 'Donne-lui un nom pour la retrouver.',
  date: 'Choisis une date à venir.',
  tropLoin: 'Cette date est trop loin : choisis une course dans les trois ans.',
  dateCourse: 'Vérifie la date.',
  distance: 'Vérifie la distance.',
  dplus: 'Vérifie le dénivelé.',
  lien: 'Le lien doit commencer par http:// ou https://.',
  ouverture: 'Vérifie la date d’ouverture.',
  ouvertureTardive: 'Les inscriptions ne peuvent pas ouvrir après la course : vérifie la date.',
  temps: MESSAGES_TEMPS.illisible,
  rang: 'Vérifie ton classement.',
};

// Une course ajoutée : un nom, une date à venir ; le reste est facultatif.
export function lireNouvelle(brut: unknown, jour: string): Lu {
  const e = (brut ?? {}) as Record<string, unknown>;
  const nom = String(e.nom ?? '').trim().slice(0, 80);
  if (!nom) return refus('nom', MESSAGES.nom);
  const date = String(e.date ?? '');
  // La course du jour s'ajoute aussi, comme sur la fiche de course.
  if (!dateValide(date) || date < jour) return refus('date', MESSAGES.date);
  if (joursAvant(date, jour) > 1100) return refus('date', MESSAGES.tropLoin);
  const suite = lireModification({ km: e.km, dplus: e.dplus, principale: e.principale === true, etat: estEtat(e.etat) ? e.etat : 'avenir',
    ouverture: e.etat === 'avenir' || e.etat === 'tirage' ? e.ouverture : '', lien: e.lien }, { date });
  return suite.ok ? { ok: true, colonnes: { nom, course_date: date, ...suite.colonnes } } : suite;
}

// Un changement : seuls les champs présents changent.
// course : la distance et le D+ déjà connus, quand le changement ne les porte pas (le temps couru se lit avec eux).
export function lireModification(brut: unknown, course: CourseSaisie = {}): Lu {
  const e = (brut ?? {}) as Record<string, unknown>;
  const c: Colonnes = {};
  if ('nom' in e) {
    const v = String(e.nom ?? '').trim().slice(0, 80);
    if (!v) return refus('nom', MESSAGES.nom);
    c.nom = v;
  }
  if ('date' in e) {
    const v = String(e.date ?? '');
    if (!dateValide(v) || v < '1990-01-01' || v > '2100-01-01') return refus('date', MESSAGES.dateCourse);
    c.course_date = v;
  }
  if ('km' in e) {
    const v = borne(e.km, 0.1, 1000, false);
    if (v === false) return refus('distance', MESSAGES.distance);
    c.distance_km = v;
  }
  if ('dplus' in e) {
    const v = borne(e.dplus, 0, 60000, true);
    if (v === false) return refus('dplus', MESSAGES.dplus);
    c.dplus_m = v;
  }
  const km = 'km' in e ? c.distance_km : course.km;
  const dplus = 'dplus' in e ? c.dplus_m : course.dplus;
  if (('km' in e || 'dplus' in e) && !denivelePossible(km, dplus)) return refus('dplus', MESSAGE_DENIVELE);
  if ('principale' in e) c.principale = e.principale === true;
  if ('etat' in e) c.inscription = estEtat(e.etat) ? e.etat : null;
  if ('ouverture' in e) {
    const v = ouvertureSure(e.ouverture);
    if (v === false) return refus('ouverture', MESSAGES.ouverture);
    const jourCourse = 'date' in e ? c.course_date : course.date;
    if (v && jourCourse && v.slice(0, 10) > jourCourse.slice(0, 10)) return refus('ouverture', MESSAGES.ouvertureTardive);
    c.ouverture_le = v;
  }
  if ('lien' in e) {
    const v = lienSur(e.lien);
    if (v === false) return refus('lien', MESSAGES.lien);
    c.lien = v;
  }
  if ('temps' in e) {
    let v: number | null = null;
    if (String(e.temps ?? '').trim()) {
      const lu = lireTempsDeCourse(e.temps, { km, dplus });
      if (!lu.ok) return refus('temps', MESSAGES_TEMPS[lu.raison]);
      v = Math.round(lu.secondes);
      if (v > 1_000_000) return refus('temps', MESSAGES.temps);
    }
    c.temps_s = v;
  }
  if ('rang' in e || 'partants' in e) {
    const rang = borne(e.rang, 1, 100000, true);
    const partants = borne(e.partants, 1, 100000, true);
    if (rang === false || partants === false || (rang !== null && partants !== null && rang > partants)) return refus('rang', MESSAGES.rang);
    c.rang = rang;
    c.partants = partants;
  }
  return { ok: true, colonnes: c };
}

// ─── Ce qui vient de la base ──────────────────────────────────────────────
export type LigneSaison = {
  id: string; nom: string; course_date: string; distance_km: number | string | null; dplus_m: number | null; principale: boolean | null;
  inscription: string | null; ouverture_le: string | null; lien: string | null; temps_s: number | null; rang: number | null;
  partants: number | null; dossier_id: string | null;
};
type DossierLu = { id: string; nom: string; date: string | null; distance_km: number | null; dplus_m: number | null; resume?: ResumeFiche | null };

const pages = (id: string) => ({ fiche: `/app/courses/${id}`, nutrition: `/app/courses/${id}/nutrition` });

const memeNom = (a: string, b: string) => a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr');
// La course sans fiche à laquelle une fiche se rattache : à sa date, celle du même nom ; sinon la seule, s'il n'y a
// qu'une fiche à cette date (13/12/2026).
function courseDeLaFiche(courses: Course[], d: { nom: string; date: string | null }, fichesCeJour: number): Course | null {
  // La fiche bâtie avec le plan cède la place à celle que la personne a faite et complétée (26/12/2026).
  const libres = courses.filter((c) => c.date === d.date && (!c.fiche || c.fiche.startsWith('/app/plan/')));
  const nommees = libres.filter((c) => memeNom(c.nom, d.nom));
  if (nommees.length === 1) return nommees[0];
  return libres.length === 1 && fichesCeJour === 1 ? libres[0] : null;
}

// Les fiches seules (« d: ») se rattachent aux courses d'un coaching, qui ne vivent pas dans courses_saison : sans cela,
// la fiche créée depuis une de ces courses faisait une seconde ligne. Une ligne du calendrier à la date d'une course du
// coaching porte ce que la personne en dit (inscription, place, résultat) et sa propre fiche : UNE SEULE course, même
// écrite sous un autre nom (coach, 26/12/2026 : « je ne veux pas de doublon »). Deux courses du coaching ce jour-là : le
// nom départage.
export function rattacherAuCoaching(connues: Course[], siennes: Course[]): Course[] {
  const liste = connues.map((c) => ({ ...c }));
  const duCoaching = (d: Course) => {
    const ceJour = liste.filter((c) => c.source === 'coach' && c.date === d.date);
    return ceJour.find((c) => memeNom(c.nom, d.nom)) ?? (ceJour.length === 1 ? ceJour[0] : null);
  };
  // Celle du même nom passe en dernier : c'est elle qui l'emporte.
  const nommee = (d: Course) => Number(liste.some((c) => c.date === d.date && memeNom(c.nom, d.nom)));
  const rangees = new Set<Course>();
  for (const d of siennes.filter((x) => x.source === 'saisie').sort((x, y) => nommee(x) - nommee(y))) {
    const course = duCoaching(d);
    if (!course) continue;
    Object.assign(course, { principale: d.principale, etat: d.etat, ouverture: d.ouverture, lien: d.lien, tempsS: d.tempsS, rang: d.rang,
      partants: d.partants }, d.fiche ? { fiche: d.fiche, nutrition: d.nutrition, ...(d.resume ? { resume: d.resume } : {}) } : {});
    rangees.add(d);
  }
  const restantes = siennes.filter((d) => {
    if (rangees.has(d)) return false;
    if (d.source !== 'dossier') return true;
    const course = courseDeLaFiche(liste, d, siennes.filter((x) => x.source === 'dossier' && x.date === d.date).length);
    if (course) Object.assign(course, { fiche: d.fiche, nutrition: d.nutrition }, d.resume ? { resume: d.resume } : {});
    return !course;
  });
  return [...liste, ...restantes];
}

// Le calendrier d'un compte : ses courses saisies, et ses dossiers de course (courses_gratuites). Un dossier déjà au
// calendrier (dossier_id) ne s'affiche qu'une fois, avec sa fiche ; de même quand, à une date, il n'y a qu'une course saisie
// et qu'un dossier (la fiche créée depuis une course du calendrier). Les dossiers sans date restent à part (sansDate).
export function fusionner<D extends DossierLu>(lignes: LigneSaison[], dossiers: D[]) {
  const connus = new Set(dossiers.map((d) => d.id));
  const pris = new Set<string>();
  const resumeDe = (id: string | null) => (id ? dossiers.find((d) => d.id === id)?.resume ?? null : null);
  const courses: Course[] = lignes.map((l) => {
    const dossier = l.dossier_id && connus.has(l.dossier_id) ? l.dossier_id : null;
    if (dossier) pris.add(dossier);
    const lien = lienSur(l.lien);
    return {
      cle: `s:${l.id}`, source: 'saisie' as const, nom: l.nom, date: l.course_date,
      km: l.distance_km == null ? null : Number(l.distance_km), dplus: l.dplus_m, principale: Boolean(l.principale),
      etat: etatAffiche(estEtat(l.inscription) ? l.inscription : null, l.ouverture_le ? l.ouverture_le.slice(0, 16) : null),
      ouverture: l.ouverture_le ? l.ouverture_le.slice(0, 16) : null,
      lien: lien || null, tempsS: l.temps_s, rang: l.rang, partants: l.partants,
      ...(dossier ? pages(dossier) : { fiche: null, nutrition: null }), profil: null,
      ...(resumeDe(dossier) ? { resume: resumeDe(dossier) } : {}),
    };
  });
  for (const d of dossiers) {
    if (pris.has(d.id) || !d.date) continue;
    const course = courseDeLaFiche(courses, d, dossiers.filter((x) => x.date === d.date && !pris.has(x.id)).length);
    if (course) {
      Object.assign(course, pages(d.id), d.resume ? { resume: d.resume } : {});
      pris.add(d.id);
    }
  }
  const restants = dossiers.filter((d) => !pris.has(d.id));
  for (const d of restants) {
    if (d.date) courses.push({ ...COURSE_VIDE, ...pages(d.id), cle: `d:${d.id}`, source: 'dossier', nom: d.nom, date: d.date, km: d.distance_km, dplus: d.dplus_m,
      ...(d.resume ? { resume: d.resume } : {}) });
  }
  return { courses: trier(courses), sansDate: restants.filter((d) => !d.date) };
}

// La silhouette d'une trace réelle (les points du moteur) : n hauteurs de 0 à 1 ; null sans trace.
export function silhouette(points: { altitude_m: number[] | null; secteurs: { dplus_m: number; dmoins_m: number }[] | null } | null | undefined, n = 70): number[] | null {
  let alt = points?.altitude_m ?? null;
  if (!alt && points?.secteurs) {
    let h = 0;
    alt = [0, ...points.secteurs.map((s) => (h += s.dplus_m - s.dmoins_m))];
  }
  if (!alt || alt.length < 3) return null;
  const pas = (alt.length - 1) / (Math.min(n, alt.length) - 1);
  const choisis = Array.from({ length: Math.min(n, alt.length) }, (_, i) => alt![Math.round(i * pas)]);
  const [min, max] = [Math.min(...choisis), Math.max(...choisis)];
  return max > min ? choisis.map((a) => Math.round(((a - min) / (max - min)) * 1000) / 1000) : null;
}
