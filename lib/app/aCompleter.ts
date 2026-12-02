/**
 * « À COMPLÉTER », CÔTÉ COACHÉ (étape 7 du dossier unique, lot 1 ; décisions du coach du 02/12/2026) : ce que le moteur attend et qui manque
 * au profil d'un coaché, en tête de son onglet Profil, chaque élément avec l'ancre de son champ dans le formulaire (id « profil-<cle> »).
 * Sur le modèle de `champsManquants` (lib/app/identiteAthlete.ts, côté coach), qu'elle ne remplace pas. Pur : aucun réseau, aucune base.
 *
 * Ce que le moteur attend (obligatoire, ou une valeur par défaut qui peut mal faire) : les deux critères, la plus longue côte, le volume par
 * semaine et la plus longue sortie, les jours disponibles, le jour de la sortie longue, le nombre de séances. Plus le niveau
 * (décision du coach du 02/12/2026 : le moteur 9.x ne le lit plus, les deux critères l'ont remplacé). JAMAIS ici, car facultatifs : le tapis, les points forts et faibles en trail, les tests.
 * Un acheteur de plan ou un compte gratuit : rien (coache faux). TEXTES : BROUILLONS.
 */
import { coteEnClair } from '../cote';
import { CRITERES, estReponseCritere } from '../criteres';

export type ElementACompleter = { cle: string; libelle: string; ancre: string };

export const TEXTES_A_COMPLETER = {
  titre: 'À compléter',
  intro: 'Il me manque ces réponses pour préparer tes semaines :',
  repere: 'à compléter',
};

// Les libellés, dans l'ordre du formulaire.
export const LIBELLES_A_COMPLETER: Record<string, string> = {
  critere_intensite: 'Tes séances de fractionné ou de seuil',
  critere_denivele: 'Tes sorties avec du dénivelé',
  cote_min: 'Ta plus longue côte',
  jours_disponibles: 'Tes jours disponibles',
  jour_sl: 'Le jour de ta sortie longue',
  freq_hebdo: 'Ton nombre de séances par semaine',
  volume_hebdo_actuel: 'Ton volume par semaine',
  sortie_longue_actuelle: 'Ta plus longue sortie',
};

export const ancreDuChamp = (cle: string) => `profil-${cle}`;

const texte = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

export function aCompleter(profil: Record<string, unknown> | null | undefined, coache: boolean): ElementACompleter[] {
  if (!coache) return [];
  const p = profil ?? {};
  const jours = Array.isArray(p.jours_disponibles) ? p.jours_disponibles.filter((j) => typeof j === 'string' && j) : [];
  const freq = Number(p.freq_hebdo);
  const manque: Record<string, boolean> = {
    ...Object.fromEntries(CRITERES.map((q) => [q.champ, !estReponseCritere(p[q.champ])])),
    cote_min: coteEnClair(p.cote_min) === null,
    jours_disponibles: jours.length === 0,
    jour_sl: !texte(p.jour_sl),
    freq_hebdo: !(Number.isInteger(freq) && freq >= 1),
    volume_hebdo_actuel: texte(p.volume_hebdo_actuel) === null,
    sortie_longue_actuelle: texte(p.sortie_longue_actuelle) === null,
  };
  return Object.entries(LIBELLES_A_COMPLETER).filter(([cle]) => manque[cle])
    .map(([cle, libelle]) => ({ cle, libelle, ancre: ancreDuChamp(cle) }));
}
