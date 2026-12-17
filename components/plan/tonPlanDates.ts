// Les dates de la page « Ton plan », en lettres. Fonctions pures, calculées à midi UTC : aucun décalage d'un jour selon le fuseau.
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const midi = (iso: string) => new Date(`${iso}T12:00:00Z`);

// Le lundi de la semaine n d'un plan qui commence le lundi `debut` ; plus : des jours en plus (6 : son dimanche).
export function lundiDe(debut: string, n: number, plus = 0): string {
  return new Date(midi(debut).getTime() + ((n - 1) * 7 + plus) * 86_400_000).toISOString().slice(0, 10);
}
export function jourDeLaSemaine(iso: string, majuscule = false): string {
  const j = JOURS[midi(iso).getUTCDay()];
  return majuscule ? j.charAt(0).toUpperCase() + j.slice(1) : j;
}
// « 8 février », « 30 mai 2027 », « 1er mars ».
export function jourEtMois(iso: string, annee = false): string {
  const d = midi(iso);
  const j = d.getUTCDate();
  return `${j === 1 ? '1er' : j} ${MOIS[d.getUTCMonth()]}${annee ? ` ${d.getUTCFullYear()}` : ''}`;
}
export function moisCourt(iso: string): string {
  return COURTS[midi(iso).getUTCMonth()];
}
// « du 8 février au 7 mars », « du 24 au 30 mai ».
export function plage(du: string, au: string): string {
  const memeMois = du.slice(0, 7) === au.slice(0, 7);
  return `du ${memeMois ? jourEtMois(du).split(' ')[0] : jourEtMois(du)} au ${jourEtMois(au)}`;
}
// Le rang d'un jour dans sa semaine, du lundi (0) au dimanche (6).
export function rangDuJour(iso: string): number {
  return (midi(iso).getUTCDay() + 6) % 7;
}
// La semaine du plan où tombe une date (1 pour la première).
export function semaineDe(debut: string, iso: string): number {
  return Math.floor((midi(iso).getTime() - midi(debut).getTime()) / 86_400_000 / 7) + 1;
}
