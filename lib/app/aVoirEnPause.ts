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

// Sa semaine, à la suite de « Ce qui fait tourner le moteur » : les réponses de sa fiche que le moteur d'un plan demande aussi ; « à remplir » sans réponse.
export function lignesDeSaSemaine(profil: Record<string, unknown> | null | undefined): { cle: string; libelle: string; valeur: string | null; modif: string }[] {
  const p = profil ?? {};
  const texte = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v));
  const jours = Array.isArray(p.jours_disponibles) ? p.jours_disponibles.map(String) : [];
  return [
    { cle: 'volume', libelle: 'Volume par semaine', valeur: texte(p.volume_hebdo_actuel) },
    { cle: 'plus-longue-sortie', libelle: 'Plus longue sortie', valeur: texte(p.sortie_longue_actuelle) },
    { cle: 'seances', libelle: 'Séances par semaine', valeur: texte(p.freq_hebdo) },
    { cle: 'jours', libelle: 'Jours disponibles', valeur: jours.length ? jours.join(', ') : null },
    { cle: 'jour-sl', libelle: 'Jour de la sortie longue', valeur: texte(p.jour_sl) },
  ].map((l) => ({ ...l, modif: '' }));
}
