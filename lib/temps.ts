/**
 * LA LECTURE D'UNE SAISIE de temps et de nombre, au même endroit pour tout le site (campagne d'essais du 22/12/2026) :
 * « 45:00 » sur un 10 km, c'est 45 minutes, jamais 45 heures. Aucune règle d'entraînement ici : seulement ce qui est
 * physiquement impossible (plus vite que les records du monde, ou une durée absurde). Pur.
 */

// Une course, pour lire un temps : sa distance et son D+, tels que saisis. Sans distance, rien ne se devine.
export type CourseSaisie = { km?: number | string | null; dplus?: number | string | null; date?: string | null };

// « 1 800 », « 540m », « 12,5 km » : un nombre, ses milliers séparés par une espace, son unité facultative. null : illisible.
export function lireNombre(brut: unknown): number | null {
  if (typeof brut === 'number') return Number.isFinite(brut) ? brut : null;
  const s = String(brut ?? '').replace(/\s+/g, ' ').trim().replace(/ ?(km|m)$/i, '');
  if (!/^-?(\d{1,3}( \d{3})+|\d+)([.,]\d+)?$|^-?[.,]\d+$/.test(s)) return null;
  return Number(s.replace(/ /g, '').replace(',', '.'));
}

// Les lectures possibles d'un temps, en secondes, celle en heures d'abord.
function lectures(brut: string): number[] {
  const t = brut.trim().toLowerCase().replace(/\s+/g, '');
  let m = /^([-+]?\d+)h(\d{1,2})(?:min|mn)?$/.exec(t);
  if (m) return Number(m[2]) < 60 ? [Number(m[1]) * 3600 + Number(m[2]) * 60] : [];
  m = /^([-+]?\d+)[h:](\d{2}):(\d{2})$/.exec(t);
  if (m) return Number(m[2]) < 60 && Number(m[3]) < 60 ? [Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])] : [];
  // « 4:02 » ou « 45:30 » : des heures et des minutes, ou des minutes et des secondes.
  m = /^([-+]?\d+):(\d{1,2})(min|mn)?$/.exec(t);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (b >= 60) return [];
    return !m[3] && m[2].length === 2 ? [a * 3600 + b * 60, a * 60 + b] : [a * 3600 + b * 60];
  }
  m = /^([-+]?\d+(?:[.,]\d+)?)(?:min|mn)$/.exec(t);
  if (m) return [Number(m[1].replace(',', '.')) * 60];
  m = /^(\d+)(?:min|mn)(\d{1,2})s?$/.exec(t);
  if (m) return Number(m[2]) < 60 ? [Number(m[1]) * 60 + Number(m[2])] : [];
  m = /^([-+]?\d+(?:[.,]\d+)?)h$/.exec(t);
  if (m) return [Number(m[1].replace(',', '.')) * 3600];
  // Un nombre seul : des heures, ou (entier) des minutes.
  m = /^[-+]?\d+(?:[.,]\d+)?$/.exec(t);
  if (m) {
    const n = Number(t.replace(',', '.'));
    return /[.,]/.test(t) ? [n * 3600] : [n * 3600, n * 60];
  }
  return [];
}

// Les bornes, très larges : sur le plat au plus 28 km/h (au-delà des records du monde), en km-effort (km + D+ / 100) de 1 à
// 30 par heure.
export function tempsPossible(secondes: number, km: unknown, dplus?: unknown): boolean {
  const k = lireNombre(km);
  if (k === null || k <= 0 || !(secondes > 0)) return secondes > 0;
  const h = secondes / 3600;
  const effort = (k + Math.max(0, lireNombre(dplus) ?? 0) / 100) / h;
  return k / h <= 28 && effort <= 30 && effort >= 1;
}

// Une course ne monte pas de plus de 1 000 m par kilomètre.
export function denivelePossible(km: unknown, dplus: unknown): boolean {
  const k = lireNombre(km);
  const d = lireNombre(dplus);
  return k === null || d === null || k <= 0 || d <= k * 1000;
}

export const MESSAGES_TEMPS = {
  illisible: 'Écris ton temps comme « 4 h 02 » ou « 52 min ».',
  ambigu: 'Précise ton temps : écris « 45 min » ou « 4 h 30 ».',
  impossible: 'Ce temps ne colle pas à la distance et au D+ de la course : vérifie-les.',
} as const;
export const MESSAGE_DENIVELE = 'Ce D+ ne colle pas à la distance : vérifie les deux.';

export type TempsLu = { ok: true; secondes: number } | { ok: false; raison: keyof typeof MESSAGES_TEMPS };

// Le temps d'une course (visé ou couru). Avec sa distance, la seule lecture possible l'emporte ; sans elle, « 4:02 » reste
// des heures et des minutes (moins de 10 devant), et ce qui peut se lire de deux façons se demande.
export function lireTempsDeCourse(brut: unknown, course: CourseSaisie = {}): TempsLu {
  const texte = String(brut ?? '');
  const toutes = lectures(texte).filter((s) => s > 0);
  if (!toutes.length) return { ok: false, raison: 'illisible' };
  const km = lireNombre(course.km);
  if (km !== null && km > 0) {
    const possibles = toutes.filter((s) => tempsPossible(s, km, course.dplus));
    return possibles.length ? { ok: true, secondes: possibles[0]! } : { ok: false, raison: 'impossible' };
  }
  if (toutes.length === 1) return { ok: true, secondes: toutes[0]! };
  return /^\s*\d\s*:/.test(texte) ? { ok: true, secondes: toutes[0]! } : { ok: false, raison: 'ambigu' };
}

// La même lecture en heures, pour une durée (volume de la semaine, sortie longue) ou un temps visé déjà écrit : sans course,
// un nombre seul et « 4:30 » sont des heures.
export function lireHeures(brut: unknown, course?: CourseSaisie): number | null {
  const texte = String(brut ?? '');
  if (course) {
    const lu = lireTempsDeCourse(texte, course);
    if (lu.ok) return lu.secondes / 3600;
  }
  const toutes = lectures(texte);
  return toutes.length ? toutes[0]! / 3600 : null;
}

// Le temps visé qui part au moteur, qui lit « 45:00 » comme 45 heures : récrit en « 0h45 » quand la course dit autre chose
// que cette lecture ; sinon tel quel, au caractère près.
export function tempsPourLeMoteur(brut: string, course: CourseSaisie): string {
  const lu = lireTempsDeCourse(brut, course);
  const brute = lectures(brut)[0];
  if (!lu.ok || brute === lu.secondes) return brut;
  const minutes = Math.max(1, Math.round(lu.secondes / 60));
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
}
