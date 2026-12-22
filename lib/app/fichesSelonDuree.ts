/**
 * « À lire avant ta course » suit la durée de la course (coach, 22/12/2026) : sous 1 h 30, la check-list seule ; la nutrition à partir
 * de 1 h 30 ; la fiche ultra au-delà de 8 h, comme avant. Durée inconnue : les trois fiches, comme avant.
 */
export const HEURES_NUTRITION = 1.5;

export function fichesSelonLaDuree<T extends { slug: string; texte?: string }>(fiches: T[], dureeH: number | null | undefined, ultra: boolean): T[] {
  const courte = typeof dureeH === 'number' && dureeH > 0 && dureeH < HEURES_NUTRITION;
  return fiches
    .filter((f) => (f.slug === 'ultra' ? ultra : !courte || f.slug === 'checklist'))
    .map((f) => (!ultra && f.texte ? { ...f, texte: f.texte.replace(', et comment tenir sur un ultra', '') } : f));
}

// La durée de la ligne « Durée … » d'une fiche de course écrite par le moteur (« 1 h 10 », « 45 min ») ; null si elle ne se lit pas.
export function dureeDesLignes(lignes: [string, string][]): number | null {
  const texte = lignes.find(([cle]) => cle.startsWith('Durée'))?.[1] ?? '';
  const h = texte.match(/(\d+)\s*h\s*(\d{1,2})?/);
  if (h) return Number(h[1]) + Number(h[2] ?? 0) / 60;
  const min = texte.match(/(\d+)\s*min/);
  return min ? Number(min[1]) / 60 : null;
}
