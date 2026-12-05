/**
 * Le coureur « Exemple » de l'app gratuite (retouche 3 du coach, 05/12/2026 : « donner envie ») : tant que la personne n'a pas fait la
 * chose, elle voit ce que ça donne, sur un coureur inventé et marqué « Exemple ». Ses tests sont une saisie comme une autre : ses
 * repères et ses zones sortent des calculs de l'app (profilGratuit.calculer, zones.ts), jamais de chiffres écrits à la main.
 * Rien d'une personne réelle ; rien n'est enregistré.
 */
import { calculer, type Saisie } from './profilGratuit';
import type { Profil } from './zones';

// Ses trois mesures : 3 minutes (830 m) puis 12 minutes (2 780 m) à fond, soit une vitesse critique de 13 km/h ; le test de la
// parole (150 bpm à 5:30 par km) ; sa FC au seuil 2 (170 bpm).
export const SAISIE_EXEMPLE: Saisie = { e1t: '3', e1d: '830', e2t: '12', e2d: '2780', fc1: '150', al1: '5:30', fc2: '170' };

export function profilExemple(): Profil {
  const c = calculer(SAISIE_EXEMPLE, '');
  if (!c.ok) throw new Error(c.message);
  return c.profil;
}

// Sa course : 18 km et 540 m de dénivelé, en 2h15 (les valeurs que le formulaire « Une nouvelle course » propose en exemple). Son
// profil, secteur par secteur : la distance, le dénivelé et la catégorie de pente (les couleurs de lib/app/charte.ts).
export const COURSE_EXEMPLE = { nom: 'Trail de la Côte sauvage', km: 18, dplus: 540, temps: '2h15' } as const;
export const PREPARATION_EXEMPLE = { nom: 'Trail des Collines', km: 12, dplus: 300 } as const;
const SECTEURS_EXEMPLE: [km: number, denivele: number, categorie: string][] = [
  [2, 20, 'vallonne'], [2.5, 200, 'montee'], [1, 130, 'montee_raide'], [2.5, -150, 'descente'],
  [3, 40, 'vallonne'], [1.5, 150, 'montee'], [2, -260, 'descente_raide'], [3.5, -130, 'descente'],
];
const PAS_EXEMPLE = 0.25;

// Les points du profil, au format que dessine ProfilCourse : un point tous les 250 m, chaque secteur d'une seule pente adoucie à ses bouts.
export function profilDeCourseExemple() {
  const km = [0];
  const altitude_m = [60];
  const plages: [number, number, string][] = [];
  for (const [distance, denivele, categorie] of SECTEURS_EXEMPLE) {
    const debut = km.length - 1;
    const [km0, alt0, n] = [km[debut]!, altitude_m[debut]!, Math.round(distance / PAS_EXEMPLE)];
    for (let i = 1; i <= n; i += 1) {
      km.push(km0 + i * PAS_EXEMPLE);
      altitude_m.push(Math.round((alt0 + denivele * (1 - Math.cos((Math.PI * i) / n)) / 2) * 10) / 10);
    }
    plages.push([debut, km.length - 1, categorie]);
  }
  return { pas_km: PAS_EXEMPLE, km, altitude_m, plages, secteurs: null };
}

// La répartition de ses pentes, en part de la distance, de la descente raide à la montée raide (le format que dessine RepartitionPentes).
const LIBELLES_PENTE: [cle: string, libelle: string][] = [
  ['descente_raide', 'Descente raide'], ['descente', 'Descente'], ['vallonne', 'Vallonné'], ['montee', 'Montée'], ['montee_raide', 'Montée raide'],
];
export function pentesExemple(): [string, string, number][] {
  const total = SECTEURS_EXEMPLE.reduce((a, [km]) => a + km, 0);
  return LIBELLES_PENTE.map(([cle, libelle]) => [cle, libelle, (SECTEURS_EXEMPLE.filter((x) => x[2] === cle).reduce((a, [km]) => a + km, 0) / total) * 100]);
}

// Son calendrier : le mois qui suit « jour » (AAAA-MM-JJ), semaine du lundi au dimanche, avec deux courses, une de préparation le
// deuxième dimanche et son objectif le quatrième. cases : les jours du mois, précédés des cases vides de la première semaine.
export function moisExemple(jour: string) {
  const [a, m] = [Number(jour.slice(0, 4)), Number(jour.slice(5, 7))];
  const premier = new Date(Date.UTC(a, m, 1, 12)); // le mois de « jour » compte de 1 à 12 : c'est déjà l'indice du mois suivant
  const vides = (premier.getUTCDay() + 6) % 7;
  const jours = new Date(Date.UTC(premier.getUTCFullYear(), premier.getUTCMonth() + 1, 0, 12)).getUTCDate();
  const dimanche = 7 - vides;
  return {
    mois: premier.toISOString().slice(0, 7),
    titre: new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(premier),
    cases: [...Array.from({ length: vides }, () => null), ...Array.from({ length: jours }, (_, i) => i + 1)] as (number | null)[],
    preparation: { jour: dimanche + 7, ...PREPARATION_EXEMPLE },
    objectif: { jour: dimanche + 21, ...COURSE_EXEMPLE },
  };
}
