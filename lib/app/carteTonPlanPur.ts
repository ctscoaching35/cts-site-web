// Aucun réseau, aucune base : la carte « Ton plan » de l'accueil (scripts/test-carte-ton-plan.mjs).
/**
 * LA CARTE « TON PLAN » DE L'ACCUEIL (19/12/2026) : l'acheteur garde l'app gratuite entière ; son accueil lui montre son
 * plan en une carte, qui mène à sa page « Ton plan ». Le plan est celui que cette page ouvre (choisirPlanAchete). Elle se
 * montre tant que la préparation court (ni arrêtée, ni passée) et se tait quand le rappel « Vérifie tes réponses » parle
 * déjà de ce plan : jamais deux cartes pour le même.
 */
import { jourDeLaSemaine, jourEtMois, semaineDe } from '@/components/plan/tonPlanDates';

export type CarteTonPlan = { nom: string; ligne: string };

type Ligne = {
  id: string; course_date: string;
  donnees: { course: { nom: string; date_debut_plan: string }; vendu: { arretee_le?: string } };
};

/**
 * vue : le début et le nombre de semaines de sa page « Ton plan », quand elle se lit ; sans elle, le début gardé à l'achat,
 * et la semaine sans son total.
 */
export function carteTonPlan(plan: Ligne | null, jour: string, rappelPour: string | null, vue: { debut: string; semaines: number } | null): CarteTonPlan | null {
  if (!plan || plan.donnees.vendu.arretee_le || plan.course_date < jour || plan.id === rappelPour) return null;
  const nom = String(plan.donnees.course.nom ?? '').trim();
  const debut = vue?.debut ?? plan.donnees.course.date_debut_plan;
  if (!nom || !/^\d{4}-\d{2}-\d{2}$/.test(String(debut))) return null;
  if (jour < debut) return { nom, ligne: `Début le ${jourDeLaSemaine(debut)} ${jourEtMois(debut)}` };
  const semaine = semaineDe(debut, jour);
  return { nom, ligne: vue ? `Semaine ${Math.min(vue.semaines, semaine)} sur ${vue.semaines}` : `Semaine ${semaine}` };
}
