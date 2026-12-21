/**
 * LE PLAN D'UN COACHING DANS LA DÉMONSTRATION DE L'ESPACE COACH (lib/app/demonstrationCoach.ts), en développement seulement : l'écran s'y relit
 * avec un coaché fictif, sans moteur ni Nolio. Le questionnaire est celui que le socle construit (sur la base en mémoire) ; la SL minimale, le brouillon
 * et le plan relu sont inventés ici. Rien ne s'enregistre, rien ne part : générer et envoyer répondent REFUS_DEMONSTRATION (actionsPlanCoaching.ts).
 * Sans import du socle (seul le geste du coach l'importe, scripts/test-plan-coaching-protection.mjs) : le socle est passé en argument.
 */

// La SL minimale inventée, dite dès que le reste est rempli (comme le moteur).
export const SL_MINIMALE_DE_DEMONSTRATION = 105;
export const VERSION_DE_DEMONSTRATION = 'démonstration';
/** Les états que l'adresse montre en démonstration : ?etat=brouillon, ?etat=envoye, ?etat=reprise (un envoi interrompu). */
export const ETATS_DE_DEMONSTRATION = ['aucun', 'brouillon', 'envoye', 'reprise'] as const;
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

// La saisie et l'état d'un brouillon inventé, pour relire l'écran après la génération (?etat=brouillon).
export const SAISIE_DU_BROUILLON = (debut: string) => ({ terrain_sl: 'vallonne', renfo: 'parfois', sl_actuelle_min: 120, date_debut: debut });
export function etatDeDemonstration(voulu: EtatDeDemonstration, debut: string, jour: string = debut) {
  if (voulu === 'brouillon') {
    return { etat: 'brouillon' as const, genere_le: jour, date_debut: debut, sl_actuelle_min: 120, saisie: SAISIE_DU_BROUILLON(debut), version: VERSION_DE_DEMONSTRATION,
      semaines: PLAN_DE_DEMONSTRATION(debut).semaines.length };
  }
  if (voulu === 'envoye') return { etat: 'envoye' as const, envoi: 'fait' as const };
  if (voulu === 'reprise') return { etat: 'envoye' as const, envoi: 'en_cours' as const };
  return { etat: 'aucun' as const };
}

// Trois semaines inventées, à la forme que le moteur rend (`semaines[].nolio` : cycle, séances, notes), pour « Relire le plan ».
const jour = (debut: string, n: number) => new Date(Date.parse(`${debut}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const seance = (id: string, date: string, name: string, minutes: number) => ({ id, famille: 'ef', metriques: [], nolio: { name, date_start: date, duration: { value: minutes * 60, unit: 's' } } });
export const PLAN_DE_DEMONSTRATION = (debut: string) => ({
  coaching: true as const, date_debut: debut, genere_le: debut, version_moteur: VERSION_DE_DEMONSTRATION, sl_actuelle_min: 120, sl_minimale_min: SL_MINIMALE_DE_DEMONSTRATION,
  semaines: [0, 1, 2].map((s) => ({
    numero: s + 1,
    nolio: {
      cycle: { name: s < 2 ? 'Fondations' : 'Semaine allégée', date_start: jour(debut, s * 7), date_end: jour(debut, s * 7 + 6) },
      seances: [
        seance(`S${s + 1}-mardi`, jour(debut, s * 7 + 1), 'Endurance fondamentale', 50),
        seance(`S${s + 1}-jeudi`, jour(debut, s * 7 + 3), s < 2 ? 'Côtes courtes' : 'Endurance fondamentale', 60),
        seance(`S${s + 1}-dimanche`, jour(debut, s * 7 + 6), 'Sortie longue', s === 0 ? 120 : s === 1 ? 135 : 100),
      ],
      notes: [],
    },
  })),
});
