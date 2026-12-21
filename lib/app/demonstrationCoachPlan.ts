/**
 * LE PLAN D'UN COACHING DANS LA DÉMONSTRATION DE L'ESPACE COACH (lib/app/demonstrationCoach.ts), en développement seulement : l'écran s'y relit
 * avec un coaché fictif, sans moteur ni Nolio. Le questionnaire est celui que le socle construit (sur la base en mémoire) ; la SL minimale et les états
 * d'après l'envoi sont inventés ici. Rien ne s'enregistre, rien ne part : générer et envoyer répondent REFUS_DEMONSTRATION (actionsPlanCoaching.ts).
 * Sans import du socle (seul le geste du coach l'importe, scripts/test-plan-coaching-protection.mjs) : le socle est passé en argument.
 */

// La SL minimale inventée, dite dès que le reste est rempli (comme le moteur).
export const SL_MINIMALE_DE_DEMONSTRATION = 105;
export const VERSION_DE_DEMONSTRATION = 'démonstration';
/** Les états que l'adresse montre en démonstration : ?etat=reprise (un envoi interrompu), ?etat=envoye. */
export const ETATS_DE_DEMONSTRATION = ['aucun', 'reprise', 'envoye'] as const;
export type EtatDeDemonstration = (typeof ETATS_DE_DEMONSTRATION)[number];
export const etatVoulu = (v: unknown): EtatDeDemonstration => (ETATS_DE_DEMONSTRATION as readonly string[]).includes(String(v)) ? (v as EtatDeDemonstration) : 'aucun';

type Saisie = { date_debut?: string | null } & Record<string, unknown>;
type Formulaire = { ok: true; questionnaire: Record<string, unknown>; manquants: { champ: string }[]; sl_minimale: { minutes: number | null; version: string | null } | null };

/**
 * Le formulaire de l'écran, sans le moteur : le socle est appelé SANS le jour de départ (il ne demande alors rien au moteur), puis le jour de départ
 * est remis et la SL minimale inventée est dite quand rien d'autre ne manque.
 */
export async function preparerEnDemonstration<F extends Formulaire, E extends { ok: false }>(preparer: (saisie: Saisie) => Promise<F | E>, saisie: Saisie = {}): Promise<F | E> {
  const f = await preparer({ ...saisie, date_debut: null });
  if (!f.ok) return f;
  const debut = typeof saisie.date_debut === 'string' && saisie.date_debut.trim() ? saisie.date_debut : null;
  const manquants = f.manquants.filter((m) => !(debut && m.champ === 'date_debut'));
  const peutCalculer = !manquants.some((m) => m.champ !== 'sl_actuelle_min');
  return { ...f, questionnaire: debut ? { ...f.questionnaire, date_debut: debut } : f.questionnaire, manquants,
    sl_minimale: peutCalculer ? { minutes: SL_MINIMALE_DE_DEMONSTRATION, version: VERSION_DE_DEMONSTRATION } : null };
}

// L'état montré par l'adresse : un envoi interrompu (?etat=reprise) ou fini (?etat=envoye).
export function etatDeDemonstration(voulu: EtatDeDemonstration) {
  if (voulu === 'envoye') return { etat: 'envoye' as const, envoi: 'fait' as const };
  if (voulu === 'reprise') return { etat: 'envoye' as const, envoi: 'en_cours' as const };
  return { etat: 'aucun' as const };
}
