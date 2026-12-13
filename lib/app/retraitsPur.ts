/**
 * Ce qu'un retrait cache (décision du coach du 13/12/2026 : l'athlète retire librement ses courses). Pur.
 * La clé garde la date : un nouvel objectif, à une autre date, n'est pas caché par un retrait d'avant.
 */
export const cleRetrait = (c: { cle: string; date: string }) => `${c.cle}|${c.date}`;

// Les courses qui restent : ni retirées (cles), ni d'un objectif dont le retrait attend le coach (plans).
export function sansRetirees<C extends { cle: string; date: string; plan?: string }>(courses: C[], cles: Set<string>, plans: Set<string> = new Set()): C[] {
  return courses.filter((c) => !cles.has(cleRetrait(c)) && !(c.plan && plans.has(c.plan)));
}
