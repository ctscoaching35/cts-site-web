/**
 * LE PLAN VENDU DANS LA BASE (lot 3a, 398, 443, 444, 687) : une ligne `plans` comme les autres, marquée par `schema`.
 * `intake` : ses réponses (jamais la santé) ; `donnees` : de quoi nommer la course et l'acheteur, et `vendu` (les dates,
 * la page « Ton plan » en données, le plan entier une fois écrit). Aucune colonne nouvelle. Pur : sans réseau ni base.
 */
import { semaineDe } from '@/components/plan/tonPlanDates';

// Hors des schémas de l'app (SCHEMA_PLAN) : ces lignes ne se lisent jamais comme un plan d'avant (lib/app/contexte.ts).
export const SCHEMA_VENDU = 100;

export type Vendu = {
  duree_mois: number;
  date_achat: string;
  // Le jour où le plan s'écrit (443) : l'achat, ou le vendredi d'avant sa première semaine.
  ecrire_le: string;
  // Le `ton_plan` du moteur, tel quel (lib/tonPlan.ts le lit) ; null : pas encore obtenu.
  ton_plan: unknown;
  // Le plan entier de /v1/plan-vendu (le lot 3b le posera dans Nolio) ; null tant qu'il n'est pas écrit.
  plan: Record<string, unknown> | null;
  version_moteur: string | null;
  // Ses réponses revérifiées avant le début (444) ; absentes : celles de l'achat (`intake`).
  reponses_validees?: Record<string, unknown>;
  // L'envoi dans Nolio (lib/app/planVenduEnvoi.ts) : « fait » quand tout est posé ; profil : les repères déjà portés
  // par ses zones Nolio (lib/app/planVenduCibles.ts).
  envoi?: { etat: 'en_cours' | 'fait'; erreurs?: number; profil?: string };
};
export type DonneesVendu = {
  athlete: { nom: string };
  course: { nom: string; date: string; date_debut_plan: string };
  vendu: Vendu;
};

// La santé n'est jamais rangée (440) : le moteur ne la rend pas, et rien de tel ne passerait.
const SANTE = /blessure|douleur|coeur|cœur|medecin|médecin|sante|santé|coupure/i;
export const sansSante = (reponses: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(reponses).filter(([cle]) => !SANTE.test(cle)));

export const ajouterJoursIso = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** La semaine où il en est (« semaine N sur M ») : null avant le début ; après la course, la dernière. */
export function semaineEnCours(debut: string, nombre: number, jour: string): number | null {
  if (jour < debut) return null;
  return Math.min(nombre, semaineDe(debut, jour));
}
