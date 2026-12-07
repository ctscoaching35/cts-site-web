/**
 * LA PLUS LONGUE CÔTE, EN MINUTES (décision du coach du 23/11/2026, entrée 188 ; « pas de côte » retiré le 24/11, entrée 191) : elle se
 * dit en minutes, à la place des quatre cases du terrain (« jusqu'à 1 min 30 », « de 2 à 5 min », « de 5 à 10 min », « plus de 10 min »).
 * Tout athlète a accès à une côte, même courte (un pont, une rampe de parking, des escaliers) : la question demande toujours des minutes.
 * Fonctions pures, sans réseau ni base, partagées par l'achat, le coaching et la fiche du coaché.
 *
 * LE PLANCHER : 1 minute, comme le moteur (CONTRAT_API_CTS.md, 24/11/2026) : une réponse sous 1 min vaut 1 min (la réponse est lue, jamais
 * refusée), une réponse absente reste absente (le moteur lui donne 1 min).
 *
 * CE QUE LIT LE MOTEUR : le moteur en ligne (8.474) lit encore l'ancien `terrain`, à quatre valeurs ; il vient de ce nombre
 * (`terrainDeLaCote`), et les minutes ne partent pas à l'achat tant que l'achat reste sur la 8.474. La 9.0 lit `parametres.cote_min`,
 * le nombre de minutes (lib/app/moteurV9.ts) ; sa tranche `cote_max` (`1m30` | `2-5` | `5-10` | `10+`) n'est lue que sans `cote_min`, en
 * transition : `coteMaxDe` la donne.
 *
 * LES BORNES de la tranche (celles du moteur : 1,5 / 5 / 10 min, « 10+ » vaut 10 min) : jusqu'à 1 min 30, `1m30` ; moins de 5 min,
 * `2-5` ; moins de 10 min, `5-10` ; 10 min et plus, `10+`. Le tapis ne se lie plus à ces bornes : il se demande à tous, et le moteur 9.0 s'en sert quand la côte
 * ne tient pas la montée de la séance (CONTRAT_API_CTS.md, `tapis`).
 */

// Le plancher : la plus petite côte que lit le moteur, en minutes.
export const COTE_PLANCHER_MIN = 1;
// Au-delà, la réponse n'est pas lue (une faute de frappe, pas une côte).
export const COTE_MAX_MIN = 240;

export type CoteMax = '1m30' | '2-5' | '5-10' | '10+';
export type Terrain = 'vallonne' | 'intermediaire' | 'pentu' | 'tres_pentu';

// Les textes de la question, validés par le coach (23/11/2026) : l'achat, le coaching et la fiche disent la même chose.
export const TEXTES_COTE = {
  question:
    'Ta plus longue côte près de chez toi : combien de minutes pour la monter de bas en haut, en trottinant à ton allure d’endurance (tu peux parler), sans t’arrêter ? Si elle est trop raide pour trottiner, compte en marchant vite. Si tu ne sais pas, chronomètre-la à ta prochaine sortie.',
  unite: 'minutes',
  // Sous la question (le coach, 24/11/2026) : l'aide de qui n'a pas de vraie côte.
  aide: 'Écris-la en minutes, ou en minutes et secondes : 12, 3\'30 ou 3 min 30. Pas de vraie côte ? Pense à un pont, une rampe de parking ou des escaliers.',
  // Posée à tous, plus seulement avec une côte de moins de 5 min (23/11/2026).
  tapis: 'As-tu accès à un tapis de course qui monte ?',
  // TEXTES : BROUILLONS, à faire valider par le coach.
  // Décision 236 (S51) : une consigne, la même pour qui demande le coaching et pour le coaché ; `illisibleSa` pour le coach, sur la fiche.
  illisible: 'Écris ta plus longue côte en minutes (12) ou en minutes et secondes (3\'30, 3 min 30), sans virgule.',
  // La fiche du coaché, dite par le coach.
  sa: 'Sa plus longue côte, en minutes',
  illisibleSa: 'Écris sa plus longue côte en minutes (12) ou en minutes et secondes (3\'30, 3 min 30), sans virgule.',
};

// Des minutes et des secondes (vu en ligne le 26/11/2026 : « 1min30 » comptait comme une côte absente) : « 1min30 », « 1 min 30 », « 1'30 », « 1’30" » (un ou deux chiffres de secondes) et « 1:30 »
// (deux). « 1m30 » ne se lit pas (m : des mètres ?).
const MINUTES_SECONDES = /^(\d+)\s*(?:minutes?|min|mn|'|’|′)\s*(\d{1,2})\s*(?:secondes?|sec|s|"|''|’’|”|″|»)?$/;
const DEUX_POINTS = /^(\d+)\s*:\s*(\d{2})\s*(?:minutes?|min)?$/;

/**
 * Ce que dit la réponse : un nombre de minutes, au dixième, d'au moins 1 (une réponse plus courte, 0 compris, vaut 1 : le plancher du
 * moteur) et d'au plus 240 ; null si elle ne se lit pas ou manque. Lit « 12 », « 12,5 », « 12 min », des minutes et des secondes (« 1min30 », « 1:30 ») et un nombre déjà lu.
 */
export function lireCote(v: unknown): number | null {
  let n: number;
  if (typeof v === 'number') n = v;
  else {
    const texte = String(v ?? '').trim().toLowerCase();
    const ms = MINUTES_SECONDES.exec(texte) ?? DEUX_POINTS.exec(texte);
    if (ms) {
      if (Number(ms[2]) > 59) return null;
      n = Number(ms[1]) + Number(ms[2]) / 60;
    } else {
      const m = /^(\d+(?:[.,]\d+)?)\s*(?:min|minutes?)?$/.exec(texte);
      if (!m) return null;
      n = Number(m[1].replace(',', '.'));
    }
  }
  if (!Number.isFinite(n) || n < 0 || n > COTE_MAX_MIN) return null;
  return Math.max(COTE_PLANCHER_MIN, Math.round(n * 10) / 10);
}

// La tranche de la côte, pour la 9.0 en transition (`cote_max`) ; null si la réponse ne se lit pas.
export function coteMaxDe(v: unknown): CoteMax | null {
  const c = lireCote(v);
  if (c === null) return null;
  if (c <= 1.5) return '1m30';
  if (c < 5) return '2-5';
  return c < 10 ? '5-10' : '10+';
}

// Les quatre anciennes valeurs du terrain, que lit le moteur en ligne : leur tranche de côte.
export const TERRAIN_DE_COTE: Record<CoteMax, Terrain> = { '1m30': 'vallonne', '2-5': 'intermediaire', '5-10': 'pentu', '10+': 'tres_pentu' };

// L'ancien terrain que donne la réponse ; null si elle ne se lit pas (alors la valeur d'avant reste, ou rien).
export function terrainDeLaCote(v: unknown): Terrain | null {
  const t = coteMaxDe(v);
  return t ? TERRAIN_DE_COTE[t] : null;
}

// Ce que tape quelqu'un (coach, 07/12/2026) : des minutes entières ou des minutes et secondes (« 12 », « 3\'30 », « 3min30 »), jamais « 3,5 » ni
// « 3.5 » (3 min 30 ou 3 min 50 ?). Une valeur déjà gardée (« 3.5 ») se lit toujours par `lireCote` : seule la saisie est stricte.
export function lireCoteSaisie(v: unknown): number | null {
  if (typeof v === 'string' && /^\s*\d+\s*[.,]\s*\d+\s*(?:min|minutes?)?\s*$/i.test(v)) return null;
  return lireCote(v);
}

const minutesEtSecondes = (c: number): [number, number] => {
  let m = Math.floor(c);
  let s = Math.round(((c - m) * 60) / 5) * 5;
  if (s === 60) { m += 1; s = 0; }
  return [m, s];
};

// La réponse en clair : « 12 min », « 3 min 30 » (les secondes au plus proche de 5) ; null si elle ne se lit pas ou manque.
export function coteEnClair(v: unknown): string | null {
  const c = lireCote(v);
  if (c === null) return null;
  const [m, s] = minutesEtSecondes(c);
  return s ? `${m} min ${s}` : `${m} min`;
}

// Pour le champ de saisie : « 12 » ou « 3\'30 » ; null si elle ne se lit pas.
export function coteAEcrire(v: unknown): string | null {
  const c = lireCote(v);
  if (c === null) return null;
  const [m, s] = minutesEtSecondes(c);
  return s ? `${m}'${String(s).padStart(2, '0')}` : String(m);
}
