/**
 * « À VOIR », EN HAUT DE LA PAGE D'UN COACHÉ PENDANT LA PAUSE (coach, 07/12/2026 : « s'il y a quelque chose à voir pour cet athlète, tu me le notes en haut de page ») : la santé et les signaux de la
 * semaine, sa demande, ce qui empêche de le lire ; jamais ce que le moteur attend pour écrire. Et sa semaine notée 4 sur 10 ou moins. Pur.
 */
export const NOTE_A_VOIR = 4;
const GENRES_UTILES = ['demande', 'nolio', 'accord'];

export function lignesAVoir<L extends { type: string; point?: { niveau?: string; genre?: string } }>(lignes: L[]): L[] {
  return lignes.filter((l) => l.type === 'point' && (l.point?.niveau === 'sante' || GENRES_UTILES.includes(String(l.point?.genre))));
}

export function noteAVoir(note: number | null | undefined, date: string): { cle: string; texte: string } | null {
  return note != null && note <= NOTE_A_VOIR ? { cle: `note:${date}`, texte: `semaine notée ${String(note).replace('.', ',')}/10` } : null;
}
