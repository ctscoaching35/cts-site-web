/**
 * LE PLAN D'UN COACHING DANS LA BASE (21/12, décisions 737 à 746 ; revu le 22/12) : écrit une fois par le moteur (POST /v1/plan-coaching), gardé
 * dans la table `plans_coaching` (planCoachingStockage.ts), JAMAIS sur la ligne `plans` de l'objectif : l'app du coaché lit cette ligne (objectif, course,
 * fiche de course, saison) et rien ne doit y changer. Envoyé dans Nolio au clic du coach, puis PLUS RIEN D'AUTOMATIQUE (779 : les corrections du moteur ne partent qu'au clic) (740) : le coach retouche à la main.
 * Pur : sans réseau ni base.
 *
 * LA PROTECTION (740), plusieurs verrous qui se recoupent :
 *   1. la table n'est lue par aucun passage automatique : seuls planCoaching.ts, planCoachingEnvoi.ts et planCoachingStockage.ts l'ouvrent ;
 *   2. l'objectif qui a un plan de coaching compte parmi ceux qu'on programme « à la main » (plansALaMain, lib/app/ecriture.ts) : ni semaine, ni trame,
 *      ni départ, ni questionnaire, ni réalignement ne s'écrivent dans son Nolio ;
 *   3. le plan n'est envoyé que par le clic du coach ; ensuite seul le report des corrections du moteur l'écrit (au clic aussi),
 *      et jamais sur ce que le coach a touché.
 * Depuis le 25/12, un objectif créé d'un clic sur une course (actionsObjectifDeCourse.ts) porte le schéma 101 et `coaching: true`, avec la course seulement :
 * les filtres `estPlanDeCoaching` / `SCHEMA_COACHING` le tiennent hors de l'app du coaché et des passages automatiques.
 * scripts/test-plan-coaching-protection.mjs échoue si un passage écrit dans Nolio pour un objectif qui a un plan de coaching.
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
  // Le questionnaire parti au moteur (22/12) : ce qui se rejoue pour reporter ses corrections. Absent des plans d'avant.
  questionnaire?: Record<string, unknown>;
  // Le dernier report des corrections du moteur (planCoachingCorrections.ts).
  correction?: { le: string; version: string };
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
