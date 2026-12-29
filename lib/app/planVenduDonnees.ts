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
  // Le plan vient d'être réécrit : ce qui est posé dans Nolio est à remplacer (planVenduEnvoi.ts).
  remplacer?: string | null;
  // Le `ton_plan` du moteur, tel quel (lib/tonPlan.ts le lit) ; null : pas encore obtenu.
  ton_plan: unknown;
  // Le plan entier de /v1/plan-vendu (le lot 3b le posera dans Nolio) ; null tant qu'il n'est pas écrit.
  plan: Record<string, unknown> | null;
  version_moteur: string | null;
  // La stratégie de nutrition portée par le plan écrit (707, lib/app/planVenduNutrition.ts) ; absente : aucune.
  nutrition?: string;
  // Ses réponses revérifiées avant le début (444) ; absentes : celles de l'achat (`intake`).
  reponses_validees?: Record<string, unknown>;
  // Les e-mails partis avant le début (442, 444), à leur jour : jamais deux fois.
  rappels?: Partial<Record<Rappel, string>>;
  // La préparation arrêtée, remboursée : plus rien ne s'écrit ni ne part.
  arretee_le?: string;
  // L'envoi dans Nolio (lib/app/planVenduEnvoi.ts) : « fait » quand tout est posé ; profil : les repères déjà portés
  // par ses zones Nolio (lib/app/planVenduCibles.ts).
  envoi?: { etat: 'en_cours' | 'fait'; erreurs?: number; profil?: string };
};
export type DonneesVendu = {
  athlete: { nom: string };
  course: { nom: string; date: string; date_debut_plan: string };
  vendu: Vendu;
};

export type Rappel = 'j7' | 'j4' | 'j1';

// Les réponses qui se revérifient avant le début (445 : la course, le chrono et la formule restent verrouillés).
export const REPONSES_MODIFIABLES = ['criteres', 'sl_position', 'cote_min', 'terrain_sl', 'tapis', 'jours_disponibles', 'freq_hebdo', 'jour_sl'] as const;

/** Ses réponses de l'achat, où seules les réponses modifiables viennent de la revérification. */
export function reponsesRevues(achat: Record<string, unknown>, revues: Record<string, unknown>): Record<string, unknown> {
  return { ...achat, ...Object.fromEntries(REPONSES_MODIFIABLES.filter((c) => revues[c] !== undefined).map((c) => [c, revues[c]])) };
}

/**
 * Les réponses se modifient de l'achat à la veille du début, plan écrit ou non (coach, 29/12/2026 : le plan s'écrit dès
 * l'achat et se réécrit s'il les corrige ; remplace l'écriture à J−3, 443, 444). Jamais après un arrêt.
 */
export function verificationOuverte(d: DonneesVendu, jour: string): boolean {
  return !d.vendu.arretee_le && jour < d.course.date_debut_plan;
}

/** À partir du lundi J−7, on lui demande de les vérifier : le rappel de l'accueil et les e-mails (444). */
export function tempsDeVerifier(d: DonneesVendu, jour: string): boolean {
  return verificationOuverte(d, jour) && jour >= ajouterJoursIso(d.course.date_debut_plan, -7);
}

/** L'e-mail dû ce jour-là (442, 444), pas encore parti ; null sinon. */
export function rappelDuJour(d: DonneesVendu, jour: string): Rappel | null {
  const v = d.vendu;
  const j = (n: number) => ajouterJoursIso(d.course.date_debut_plan, -n);
  if (v.arretee_le) return null;
  // Le dimanche : le plan commence demain (écrit), sauf s'il l'a acheté le jour même.
  if (jour === j(1)) return v.plan && v.date_achat < jour && !v.rappels?.j1 ? 'j1' : null;
  if (!tempsDeVerifier(d, jour)) return null;
  // J−7 se rattrape jusqu'au mercredi et part toujours, même après une correction faite des mois avant (coach, 18/12) ;
  // la relance, le jeudi seulement, à qui n'a jamais validé ni modifié.
  if (jour < j(4)) return v.rappels?.j7 ? null : 'j7';
  return jour === j(4) && !v.reponses_validees && !v.rappels?.j4 ? 'j4' : null;
}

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

/** Le « tu es ici » de la page « Ton plan » : jamais après le jour de la course (il ne se pose plus sur la dernière semaine). */
export function semaineAMontrer(debut: string, nombre: number, jour: string, dateCourse: string): number | null {
  return jour > dateCourse.slice(0, 10) ? null : semaineEnCours(debut, nombre, jour);
}
