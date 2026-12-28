/**
 * L'ÉCRAN DU PLAN D'UN COACHING, côté coach (21/12, décisions 732 à 746) : ses mots, ses champs et ses petites règles, sans réseau ni base
 * (lus par le navigateur, le serveur et scripts/test-plan-coaching-ecran.mjs). Le socle reste dans planCoaching.ts et planCoachingMoteur.ts ;
 * l'écran : components/app/coach/GenererLePlan.tsx, la page app/app/coach/plan/[id]/generer.
 */
import { deQui } from './elision';
import type { PlanPossible } from './planCoachingMoteur';

// ─── Où en est le plan d'un objectif, sur la page du coaché ─────────────────────

/** `ancien` : l'objectif est déjà lancé dans Nolio par l'écriture semaine par semaine ; le socle ne le convertit pas. */
export type EtatDuBouton = 'aucun' | 'brouillon' | 'envoye' | 'ancien';

/** `coaching` : le plan de coaching existe dans plans_coaching (planCoachingStockage.ts) ; `envoi`, son état d'envoi. La ligne `plans` n'en porte rien. */
export function etatDuBouton(l: { coaching?: unknown; envoi?: unknown; demarre_le?: unknown }): EtatDuBouton {
  if (l.coaching === true) return l.envoi ? 'envoye' : 'brouillon';
  // Un objectif déjà lancé semaine par semaine garde sa génération (22/12/2026, coach) : le plan part du jour de départ choisi.
  return 'aucun';
}

export const lienDuPlan = (planId: string) => `/app/coach/plan/${planId}/generer`;

// Ce qui reste à faire pour le plan d'un objectif, là où l'on disait « pas démarré » (25/12, 384) : le générer, reprendre son envoi (brouillon, ou envoi interrompu), ou rien.
export type PlanDUnObjectif = 'aucun' | 'a_reprendre' | 'envoye';
export function planDeLObjectif(d: { envoi?: { etat?: unknown } | null } | null | undefined): PlanDUnObjectif {
  if (!d) return 'aucun';
  return d.envoi && d.envoi.etat !== 'en_cours' ? 'envoye' : 'a_reprendre';
}

// ─── Les mots ───────────────────────────────────────────────────────────

const jourEnLettres = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/ 1 /, ' 1er ');
};
export const jourDit = jourEnLettres;

/** « 1 h 45 », « 45 min » : une durée en minutes, dite au coach. */
export const dureeDite = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}` : `${min} min`);

export const TEXTES_PLAN = {
  generer: 'Générer le plan de cette course',
  genererSonPlan: 'Générer son plan',
  reprendreLEnvoi: 'Reprendre l’envoi',
  genererEtEnvoyer: (prenom: string) => `Générer et envoyer dans le Nolio ${deQui(prenom)}`,
  reprendreCourt: 'Plan généré : reprendre l’envoi',
  planEnCours: 'Plan en cours',
  envoyeCourt: 'Plan envoyé dans Nolio',
  voir: 'Voir l’envoi',
  reprendre: 'Reprendre l’envoi',
  // Une phrase, sous l'objectif : pourquoi la génération n'est pas proposée.
  ancien: 'Déjà lancé dans Nolio, semaine par semaine : pas de plan à générer pour cette course.',
  unSeulGeste: 'Le moteur écrit le plan entier et il part aussitôt dans Nolio. Tu le relis là-bas.',
  // La confirmation, avant de générer et d'envoyer : ce qui part, d'où, ce qui ne bouge pas, où il se relit.
  confirmation: (prenom: string, debut: string) =>
    `Le plan entier part d’un coup dans le Nolio ${deQui(prenom)}, du ${jourEnLettres(debut)} à la course. Rien n’est supprimé dans Nolio : les séances déjà programmées restent. Tu le relis et tu le retouches dans Nolio.`,
  // 796 : le plan choisi, dit en tête de la confirmation quand plusieurs sont possibles.
  planChoisi: (p: PlanPossible) => `Plan ${p.mois} mois, ${demarreEn(p).replace('Démarre', 'démarre')}.`,
  dOffice: 'D’office',
  confirmer: 'Oui, générer et envoyer',
  annuler: 'Annuler',
  apresEnvoi: 'Le plan est dans son Nolio : tu le retouches là-bas. Il ne change plus tout seul.',
  corriger: 'Reporter les corrections à partir de lundi',
  confirmationCorriger: 'Si le moteur a changé depuis ce plan, les séances que tu n’as pas touchées sont mises à jour à partir de lundi, rien n’est supprimé ni déplacé, et tu reçois le détail par e-mail. Sinon, rien ne bouge dans Nolio.',
  confirmerCorriger: 'Oui, reporter',
  enTrainDePartir: 'Le plan est en train de partir dans Nolio.',
  patienter: 'Ça peut prendre quelques minutes : reste sur cette page.',
  generePasParti: 'Le plan est généré, mais rien n’est encore parti dans Nolio.',
  envoiEnCours: 'Relance l’envoi : il ne pose que ce qui manque. Le plan généré est gardé, il ne se regénère pas.',
  sansTrace: 'Sans trace GPX, le plan part de la distance et du D+.',
  avecTrace: 'La trace GPX de l’objectif part au moteur avec le reste.',
  curseurs: 'Tes curseurs. Tu les règles seul : ils ne sont jamais demandés à l’athlète.',
  slAide: (min: number | null) => (min === null ? 'De 30 min à 6 h.' : `Au moins ${dureeDite(min)} : c’est la minimale pour ce départ. Tu peux la monter.`),
  slAttente: 'La minimale s’affiche dès que le reste est rempli.',
  slAffutage: 'Il ne reste que l’affûtage : toute sortie longue de 30 min à 6 h convient.',
} as const;

// ─── Les champs de l'écran ──────────────────────────────────────────────────

export type GenreDeChamp = 'lecture' | 'nombre' | 'texte' | 'cran' | 'terrain' | 'ouinon' | 'jours' | 'jour';
export type ChampDeLEcran = {
  // `cle` : la clé de la saisie du coach (SaisieDuCoach) ; `champ` : celle du questionnaire du moteur (CHAMPS_DU_QUESTIONNAIRE).
  cle: string; champ: string; titre: string; genre: GenreDeChamp; groupe: 'course' | 'semaine' | 'curseurs'; source: 'objectif' | 'profil' | 'coach'; unite?: string; aide?: string;
};

export const CHAMPS_DE_L_ECRAN: ChampDeLEcran[] = [
  { cle: 'course_nom', champ: 'course_nom', titre: 'Course', genre: 'lecture', groupe: 'course', source: 'objectif' },
  { cle: 'date_course', champ: 'date_course', titre: 'Date de la course', genre: 'lecture', groupe: 'course', source: 'objectif' },
  { cle: 'distance_km', champ: 'distance_km', titre: 'Distance', genre: 'nombre', groupe: 'course', source: 'objectif', unite: 'km' },
  { cle: 'dplus_m', champ: 'dplus_m', titre: 'Dénivelé positif', genre: 'nombre', groupe: 'course', source: 'objectif', unite: 'm' },
  { cle: 'dmoins_m', champ: 'dmoins_m', titre: 'Dénivelé négatif', genre: 'nombre', groupe: 'course', source: 'objectif', unite: 'm' },
  { cle: 'temps_cible', champ: 'temps_cible', titre: 'Chrono visé', genre: 'texte', groupe: 'course', source: 'objectif', aide: 'Par exemple 5h30.' },
  { cle: 'jours_disponibles', champ: 'jours_disponibles', titre: 'Jours pour courir', genre: 'jours', groupe: 'semaine', source: 'profil' },
  { cle: 'freq_hebdo', champ: 'freq_hebdo', titre: 'Séances par semaine', genre: 'nombre', groupe: 'semaine', source: 'profil' },
  { cle: 'jour_sl', champ: 'jour_sl', titre: 'Jour de la sortie longue', genre: 'jour', groupe: 'semaine', source: 'profil' },
  { cle: 'terrain_sl', champ: 'terrain_sl', titre: 'Terrain des sorties longues', genre: 'terrain', groupe: 'semaine', source: 'coach', aide: 'Là où se courent ses sorties longues.' },
  { cle: 'cote_min', champ: 'cote_min', titre: 'Plus longue côte près de chez soi', genre: 'nombre', groupe: 'semaine', source: 'profil', unite: 'min' },
  { cle: 'tapis', champ: 'tapis', titre: 'Accès à un tapis qui monte', genre: 'ouinon', groupe: 'semaine', source: 'profil' },
  { cle: 'intensite', champ: 'criteres.intensite', titre: 'Fractionné et seuil', genre: 'cran', groupe: 'curseurs', source: 'profil' },
  { cle: 'mecanique', champ: 'criteres.mecanique', titre: 'Dénivelé', genre: 'cran', groupe: 'curseurs', source: 'profil' },
  { cle: 'renfo', champ: 'criteres.renfo', titre: 'Renforcement', genre: 'cran', groupe: 'curseurs', source: 'coach' },
];

export const SOURCE_DITE: Record<string, string> = { objectif: 'de l’objectif', profil: 'de son profil', coach: 'réglé par toi' };

/** La valeur d'un champ dans le questionnaire du moteur (« criteres.intensite » est rangé sous `criteres`). */
export function valeurDuQuestionnaire(q: Record<string, unknown>, champ: string): unknown {
  const [tete, sous] = champ.split('.');
  const v = sous ? (q[tete] as Record<string, unknown> | undefined)?.[sous] : q[tete];
  return v === undefined ? null : v;
}

/** Le champ de l'écran qui porte un refus du moteur (« criteres.intensite » comme « intensite ») ; null : à dire en bas, près du bouton. */
export function champDuRefus(champ: string): string | null {
  const court = champ.replace(/^criteres\./, '');
  if (court === 'sl_actuelle_min' || court === 'date_debut' || court === 'duree_mois') return court;
  return CHAMPS_DE_L_ECRAN.find((c) => c.cle === court)?.cle ?? null;
}

// ─── Le départ et la sortie longue ────────────────────────────────────────────

export const SL_BORNES = { min: 30, max: 360 };

const ajouter = (iso: string, jours: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + jours * 86_400_000).toISOString().slice(0, 10);

/** Le départ prérempli : le lundi qui vient s'il tombe avant la course, sinon aujourd'hui. Toujours modifiable : n'importe quel jour d'aujourd'hui à la course. */
export function departPropose(aujourdhui: string, course: string): string {
  const lundi = ajouter(aujourdhui, 7 - ((new Date(`${aujourdhui}T12:00:00Z`).getUTCDay() + 6) % 7));
  return course && lundi > course ? aujourdhui : lundi;
}

/** La SL du champ quand la minimale arrive : jamais sous elle ; la saisie du coach reste si elle est plus haute. */
export function slProposee(saisie: number | null, minimale: number | null): number | null {
  if (minimale === null) return saisie;
  return saisie === null || saisie < minimale ? minimale : saisie;
}

/** Ce qui cloche dans la SL saisie, en clair ; null si elle convient. */
export function refusDeLaSl(saisie: number | null, minimale: number | null): string | null {
  if (saisie === null) return 'Il manque la sortie longue de départ.';
  if (saisie < SL_BORNES.min || saisie > SL_BORNES.max) return 'La sortie longue va de 30 min à 6 h (360 min).';
  if (minimale !== null && saisie < minimale) return `Au moins ${dureeDite(minimale)} (${minimale} min) : la sortie longue ne descend pas sous la minimale.`;
  return null;
}

// ─── Le choix du plan (796) ─────────────────────────────────────────────────────

export type Phase = PlanPossible['semaines'][number]['bloc'];
export const NOMS_PHASES: Record<Phase, string> = { fondations: 'Fondations', developpement: 'Développement', specifique: 'Spécifique', affutage: 'Affûtage' };

/** Le plan coché : celui que le coach a choisi s'il est possible, sinon celui d'office. */
export const planCoche = (plans: PlanPossible[], choix: number | null | undefined): PlanPossible | null =>
  plans.find((p) => p.mois === choix) ?? plans.find((p) => p.defaut) ?? plans[0] ?? null;

export const demarreEn = (p: PlanPossible) => {
  const phase = p.semaines[0].bloc;
  return phase === 'affutage' ? 'Démarre à l’affûtage' : `Démarre en ${NOMS_PHASES[phase].toLowerCase()}`;
};

/** Les semaines reçues, comptées par phase dans l'ordre du plan ; `allegee` : la phase tient en une seule semaine, allégée (la frise, elle, raye toutes les allégées). */
export function comptesDesPhases(semaines: PlanPossible['semaines']): { phase: Phase; semaines: number; allegee: boolean }[] {
  return [...new Set(semaines.map((s) => s.bloc))].map((phase) => {
    const n = semaines.filter((s) => s.bloc === phase);
    return { phase, semaines: n.length, allegee: n.length === 1 && n[0].type === 'assimilation' };
  });
}

export const plansQuiTiennent = (plans: number, semaines: number) =>
  `${['Deux', 'Trois'][plans - 2] ?? plans} plans tiennent dans ${semaines > 1 ? `ces ${semaines} semaines` : 'cette semaine'}.`;

/** La ligne ambre : le plan choisi n'existe plus au nouveau départ. */
export const choixRetire = (mois: number, plans: PlanPossible[]) =>
  `${plans.length === 1 ? 'Avec ce départ, un seul plan est possible.' : `Avec ce départ, le plan ${mois} mois n’est plus possible.`} Ton choix est retiré.`;

/** « 4 janv. » */
export const jourCourt = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/^1 /, '1er ');
};
