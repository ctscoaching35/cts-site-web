/**
 * LE PLAN D'UN COACHING DANS LA BASE (21/12, décisions 737 à 746) : écrit une fois par le moteur (POST /v1/plan-coaching), gardé
 * sur la ligne `plans` de l'objectif du coaché, envoyé dans Nolio au clic du coach, puis PLUS RIEN D'AUTOMATIQUE (740) : le coach
 * retouche à la main. Pur : sans réseau ni base ; les accès à la base vivent dans planCoachingBase.ts.
 *
 * LA PROTECTION (740), plusieurs verrous qui se recoupent :
 *   1. `parametres = null` : la ligne sort de actualiserPlans, plansActifs, plansEnRecuperation, objectifEcrit ;
 *   2. `schema = SCHEMA_COACHING` (101), hors des schémas lus par l'app (SCHEMA_PLAN) et des plans achetés (SCHEMA_VENDU) ;
 *   3. le drapeau `donnees.coaching = true` (déjà posé par le moteur dans son plan), sans migration SQL ;
 *   4. `nolio_statut = 'coaching'` (valeur déjà admise par la contrainte de la table), jamais « actif ».
 * Chaque passage automatique écarte ces lignes avec UN seul helper : estPlanDeCoaching (en mémoire) ou `.neq('schema', SCHEMA_COACHING)`
 * (en requête). scripts/test-plan-coaching-protection.mjs échoue si un passage ne l'applique pas.
 */

export const SCHEMA_COACHING = 101;
export const STATUT_COACHING = 'coaching';

/** Ce que la ligne `plans` garde dans `donnees` : le plan du moteur tel quel (drapeau `coaching` compris), plus l'état de l'envoi. */
export type DonneesCoaching = Record<string, unknown> & {
  coaching: true;
  course: { nom: string; date: string; distance_km?: number; dplus_m?: number; date_debut_plan?: string };
  date_debut: string;
  semaines: unknown[];
  // Le jour où le coach a généré ce plan (le jour d'écriture passé au moteur) et la version du moteur.
  genere_le?: string;
  version_moteur?: string | null;
  // L'envoi dans Nolio (lib/app/planCoachingEnvoi.ts) : « fait » quand tout est posé ; envoye_le : le jour du clic du coach.
  envoi?: { etat: 'en_cours' | 'fait'; erreurs?: number; demande_le?: string };
};

type Ligne = { schema?: unknown; donnees?: unknown; nolio_statut?: unknown } | null | undefined;

/**
 * Vrai pour toute ligne qui est (ou porte) un plan de coaching : le schéma, ou le drapeau du moteur dans `donnees`. Le helper UNIQUE que
 * chaque passage automatique applique ; l'un OU l'autre suffit à protéger la ligne.
 */
export function estPlanDeCoaching(ligne: Ligne): boolean {
  if (!ligne) return false;
  if (ligne.schema === SCHEMA_COACHING) return true;
  const d = ligne.donnees as { coaching?: unknown } | null | undefined;
  return d?.coaching === true;
}

/** Les lignes qu'un passage automatique peut toucher : sans les plans de coaching. */
export const sansPlansDeCoaching = <T extends Ligne>(lignes: readonly T[] | null | undefined): T[] =>
  (lignes ?? []).filter((l) => !estPlanDeCoaching(l));
