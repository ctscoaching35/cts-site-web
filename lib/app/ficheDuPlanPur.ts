// Aucun réseau, aucune base : la fiche de course d'un plan acheté (scripts/test-fiche-du-plan.mjs).
/**
 * LA FICHE DE LA COURSE D'UN PLAN ACHETÉ (18/12/2026) : depuis sa page « Ton plan », l'acheteur ouvre la fiche de SA course.
 * Elle se reconnaît à la date de la course du plan, comme la stratégie que le plan suit (707, planVenduStrategie.ts) ; sans
 * fiche à cette date, elle se crée d'après ce qu'il a répondu à l'achat (nom, date, distance, D+, chrono), sans ressaisie.
 */
import type { SaisieCourse } from './courseLibre';

export type FicheALaDate = { id: string; nom: string | null; strategie: unknown; maj_le: string | null };

const texte = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());

/** Ce que le formulaire d'une nouvelle course aurait reçu, lu dans la ligne du plan. */
export function saisieDuPlan(p: { course_date: string; intake: Record<string, unknown>; donnees: { course: { nom: string } } }): SaisieCourse {
  return {
    nom: texte(p.intake.course_nom) || texte(p.donnees.course.nom), date: p.course_date, temps: texte(p.intake.temps_cible),
    distance: texte(p.intake.distance_km), dplus: texte(p.intake.dplus_m),
  };
}

/**
 * La fiche à ouvrir parmi celles de la date de sa course : celle dont le plan suit la stratégie (la dernière touchée qui
 * en garde une), sinon celle au nom de la course, sinon la dernière touchée. null : aucune, elle est à créer.
 */
export function ficheDeLaCourse(fiches: FicheALaDate[], nom: string): string | null {
  const recentes = [...fiches].sort((a, b) => String(b.maj_le ?? '').localeCompare(String(a.maj_le ?? '')));
  const meme = (a: string | null) => texte(a).toLocaleLowerCase('fr') === nom.trim().toLocaleLowerCase('fr');
  return (recentes.find((f) => f.strategie) ?? recentes.find((f) => meme(f.nom)) ?? recentes[0])?.id ?? null;
}

/** L'accès se montre à l'acheteur dont la préparation court encore : ni arrêtée, ni passée. */
export const ficheDuPlanOuverte = (p: { course_date: string; donnees: { vendu: { arretee_le?: string } } }, jour: string) =>
  !p.donnees.vendu.arretee_le && p.course_date >= jour;
