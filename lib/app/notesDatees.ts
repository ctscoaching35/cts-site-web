/**
 * Les notes du coach sur un athlète, datées (coach, 06/12/2026) : plusieurs notes, la plus récente en haut, une date à chacune,
 * « Effacer » par note. Sans migration : tout reste dans le champ texte des notes du dossier, une note par bloc, chaque bloc commençant
 * par une ligne « §§ AAAA-MM-JJ ». Un ancien texte sans ligne de date devient la première (la plus ancienne) note, datée de sa
 * dernière modification quand on la connaît.
 */
export type NoteDatee = { le: string | null; texte: string };

const ENTETE = /^§§ (\d{4}-\d{2}-\d{2})[ \t]*$/;

export function lireNotes(brut: string | null | undefined, dateAncienTexte: string | null = null): NoteDatee[] {
  const t = (brut ?? '').replace(/\r\n/g, '\n').trim();
  if (!t) return [];
  const notes: NoteDatee[] = [];
  let courante: NoteDatee | null = null;
  const lignes: string[] = [];
  const fermer = () => {
    if (courante) { courante.texte = lignes.join('\n').trim(); if (courante.texte) notes.push(courante); }
    lignes.length = 0;
  };
  for (const l of t.split('\n')) {
    const m = ENTETE.exec(l);
    if (m) { fermer(); courante = { le: m[1], texte: '' }; }
    else { if (!courante) courante = { le: dateAncienTexte, texte: '' }; lignes.push(l); }
  }
  fermer();
  // Stockées de la plus ancienne à la plus récente en fin de texte ; affichées la plus récente d'abord.
  return notes.reverse();
}

export function ecrireNotes(notes: NoteDatee[]): string {
  return [...notes].reverse()
    .map((n) => (n.le ? `§§ ${n.le}\n${n.texte.trim()}` : n.texte.trim()))
    .join('\n\n');
}

// Ajoute en tête (la plus récente) ; un texte vide n'ajoute rien.
export function ajouterNote(notes: NoteDatee[], texte: string, le: string): NoteDatee[] {
  const net = texte.trim();
  return net ? [{ le, texte: net }, ...notes] : notes;
}

export const effacerNote = (notes: NoteDatee[], indice: number): NoteDatee[] => notes.filter((_, i) => i !== indice);

export function jourParis(d: Date = new Date()): string {
  return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
}

export function dateLisible(le: string | null): string {
  if (!le) return '';
  const [a, m, j] = le.split('-');
  return `${j}/${m}/${a}`;
}
