/**
 * LES APPELS AU MOTEUR POUR LE PLAN D'UN COACHING (21/12, 737 à 746 ; contrat : POST /v1/plan-coaching et /v1/plan-coaching/sl-minimale),
 * côté serveur (le code X-CTS-Cle ne part jamais au navigateur). Sur le modèle de planVenduMoteur.ts. Aucun état, aucune base.
 *
 * Le questionnaire est celui du plan vendu (lib/questionnairePlan.ts, questionnaireDuMoteur) SANS `sl_position` (`duree_mois` : le plan choisi par le coach quand plusieurs sont possibles, 796), AVEC `sl_actuelle_min`
 * (la SL que le coaché court aujourd'hui) et `date_debut` (le jour où le plan commence). Il se construit ici depuis le dossier de l'athlète (son profil),
 * l'objectif (la course) et ce que le coach saisit ; `questionnaireDeCoaching` dit aussi ce qui manque encore, en clair, pour que l'écran le demande.
 */
import { DELAI_MOTEUR_MS } from '@/lib/apercu';
import { lireCote } from '@/lib/cote';
import { API_URL } from '@/lib/plan';
import { enTetesMoteur } from './cleMoteur';

// Le plan entier se projette ; le moteur peut d'abord devoir se réveiller.
const DELAI_PLAN_MS = 90_000;

// ─── Les refus du moteur, en clair pour le coach ──────────────────────────────

export type RefusMoteur = { code: string; champ: string; message: string };
/** Un refus lisible par le coach : `message` est en français, à la deuxième personne du coach, sans « ton plan » de l'acheteur. */
export type RefusCoach = RefusMoteur & { libelle: string };
export type Refus = { refus: RefusCoach[]; texte: string };

// Le nom, dans la bouche du coach, de chaque champ que le moteur peut refuser.
export const LIBELLES_DES_CHAMPS: Record<string, string> = {
  course_nom: 'le nom de la course', date_course: 'la date de la course', distance_km: 'la distance de la course', dplus_m: 'le dénivelé positif de la course',
  dmoins_m: 'le dénivelé négatif de la course', gpx: 'la trace GPX', temps_cible: 'le chrono visé', intensite: 'l’expérience en fractionné et seuil',
  mecanique: 'l’expérience en dénivelé', renfo: 'le renforcement', cote_min: 'la plus longue côte', terrain_sl: 'le terrain des sorties longues',
  tapis: 'l’accès à un tapis qui monte', jours_disponibles: 'les jours pour courir', freq_hebdo: 'le nombre de séances par semaine', jour_sl: 'le jour de la sortie longue',
  duree_mois: 'le plan', sl_actuelle_min: 'la sortie longue de départ', date_debut: 'le jour de départ', date_ecriture: 'le jour d’écriture', questionnaire: 'le questionnaire',
};
const libelleDe = (champ: string) => LIBELLES_DES_CHAMPS[champ] ?? champ;

/** Le message d'un refus, réécrit pour le coach (le moteur parle à l'acheteur : « ton plan », « tes réponses »). */
export function refusPourLeCoach(r: RefusMoteur): RefusCoach {
  const libelle = libelleDe(r.champ);
  let message: string;
  switch (r.code) {
    case 'reponse_manquante': message = `Il manque ${libelle}.`; break;
    case 'reponse_hors_bornes': message = `${capitale(libelle)} : la valeur n’est pas admise. ${r.message}`; break;
    case 'debut_passe': message = 'Le jour de départ est déjà passé : choisis aujourd’hui ou un jour à venir.'; break;
    case 'debut_apres_la_course': message = 'Le jour de départ tombe après la course : choisis un jour avant.'; break;
    case 'course_passee': message = 'La course est déjà passée : il n’y a plus de plan à écrire pour elle.'; break;
    // Le moteur redonne la minimale (« au moins 1 h 45 ») : son message est gardé tel quel.
    case 'sl_sous_la_minimale': message = r.message; break;
    default: message = r.message;
  }
  return { ...r, message, libelle };
}
const capitale = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function enRefus(corps: Record<string, unknown> | null): Refus {
  const brut = Array.isArray(corps?.refus) ? (corps!.refus as Partial<RefusMoteur>[]) : [];
  const refus = brut.map((r) => refusPourLeCoach({ code: String(r.code ?? 'refus'), champ: String(r.champ ?? ''), message: String(r.message ?? 'refus sans message') }));
  if (!refus.length) refus.push(refusPourLeCoach({ code: 'refus', champ: '', message: 'Le moteur a refusé le questionnaire sans dire pourquoi.' }));
  return { refus, texte: refus.map((r) => r.message).join(' ') };
}

// ─── Les appels ───────────────────────────────────────────────────────────────

async function appeler(route: string, questionnaire: Record<string, unknown>, dateEcriture: string, delai: number) {
  let r: Response;
  try {
    r = await fetch(`${API_URL}${route}`, {
      method: 'POST',
      headers: enTetesMoteur({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ questionnaire, date_ecriture: dateEcriture }),
      cache: 'no-store',
      signal: AbortSignal.timeout(delai),
    });
  } catch {
    throw new Error('Le moteur ne répond pas : réessaie dans un moment (il peut mettre une minute à se réveiller).');
  }
  return { statut: r.status, corps: (await r.json().catch(() => null)) as Record<string, unknown> | null };
}

const erreurDuMoteur = (route: string, statut: number) =>
  new Error(statut === 404 ? `Le moteur en ligne ne connaît pas encore ${route} (la mise en ligne du moteur 10.3 est à faire).` : `Le moteur a répondu une erreur (${route} : ${statut}).`);

/** Un plan possible à ce départ (796) : sa formule en mois et les semaines qu'il recevrait. */
export type PlanPossible = { mois: number; defaut: boolean; choisi: boolean; semaines: { bloc: 'fondations' | 'developpement' | 'specifique' | 'affutage'; type: string }[] };
const PHASES = ['fondations', 'developpement', 'specifique', 'affutage'];
// `plans` du moteur, ou rien : un moteur qui ne le rend pas encore, ou une forme inattendue, et l'écran ne propose aucun choix.
function lirePlans(brut: unknown): PlanPossible[] | null {
  if (!Array.isArray(brut) || !brut.length) return null;
  const bon = (p: PlanPossible) => Number.isInteger(p?.mois) && Array.isArray(p.semaines) && p.semaines.length > 0 && p.semaines.every((s) => PHASES.includes(s?.bloc));
  return (brut as PlanPossible[]).every(bon) ? (brut as PlanPossible[]) : null;
}

/**
 * La SL minimale que l'app coach propose avant d'écrire le plan : `minutes` (null quand il ne reste que l'affûtage : toute SL de 30 à 360 min passe).
 * Le questionnaire peut ne pas avoir `sl_actuelle_min` (le moteur ne la lit pas) ; il a `date_debut`.
 */
export async function slMinimaleDuCoaching(questionnaire: Record<string, unknown>, dateEcriture: string):
  Promise<{ minutes: number | null; version: string | null; plans?: PlanPossible[] } | Refus> {
  const { statut, corps } = await appeler('/v1/plan-coaching/sl-minimale', questionnaire, dateEcriture, DELAI_MOTEUR_MS * 3);
  if (statut === 422) return enRefus(corps);
  if (statut !== 200 || !corps || !('sl_minimale_min' in corps)) throw erreurDuMoteur('/v1/plan-coaching/sl-minimale', statut);
  const m = corps.sl_minimale_min;
  const plans = lirePlans(corps.plans);
  return { minutes: typeof m === 'number' ? m : null, version: typeof corps.version_moteur === 'string' ? corps.version_moteur : null, ...(plans ? { plans } : {}) };
}

/** Le plan entier d'un coaching, tel que le moteur le rend (`coaching: true`, `date_debut`, `semaines[].nolio`) ; refus : leurs messages en clair. */
export async function genererPlanDeCoaching(questionnaire: Record<string, unknown>, dateEcriture: string):
  Promise<{ plan: Record<string, unknown>; version: string | null } | Refus> {
  const { statut, corps } = await appeler('/v1/plan-coaching', questionnaire, dateEcriture, DELAI_PLAN_MS);
  if (statut === 422) return enRefus(corps);
  const plan = corps?.plan as Record<string, unknown> | undefined;
  if (statut !== 200 || !plan || plan.coaching !== true) throw erreurDuMoteur('/v1/plan-coaching', statut);
  return { plan, version: typeof corps?.version_moteur === 'string' ? corps.version_moteur : null };
}

/** La version du moteur en ligne (GET /v1/config), ou une erreur en clair. */
export async function versionDuMoteur(): Promise<string> {
  const r = await fetch(`${API_URL}/v1/config`, { headers: enTetesMoteur(), cache: 'no-store', signal: AbortSignal.timeout(DELAI_PLAN_MS) }).catch(() => null);
  const v = r?.ok ? ((await r.json().catch(() => null)) as { version_moteur?: unknown } | null)?.version_moteur : null;
  if (typeof v !== 'string' || !v) throw new Error('Le moteur ne donne pas sa version pour le moment : réessaie dans un moment.');
  return v;
}

export const estUnRefus = (r: unknown): r is Refus => Boolean(r && typeof r === 'object' && 'refus' in r);

// ─── Le questionnaire du moteur, depuis le dossier, l'objectif et le coach ────────────────────────────────────

type Reponse = 'jamais' | 'parfois' | 'regulier';
const REPONSES: Reponse[] = ['jamais', 'parfois', 'regulier'];
const reponseDe = (v: unknown): Reponse | null => (REPONSES.includes(v as Reponse) ? (v as Reponse) : null);

/** La course de l'objectif (sa ligne `plans` : `intake` en texte, sinon la course de son plan v1). */
export type CourseDeLObjectif = {
  nom: string; date: string; distance_km: string | number | null; dplus_m: string | number | null; dmoins_m?: string | number | null;
  temps_cible: string | null; gpx?: Record<string, unknown> | null;
};
/** Le profil de la fiche (athletes_coaches.profil), tel que le garde lib/app/profilEntrainement.ts. */
export type ProfilDuDossier = Record<string, unknown>;
/** Ce que le coach saisit ; chaque champ donné l'emporte sur le profil et l'objectif. */
export type SaisieDuCoach = {
  sl_actuelle_min?: number | string | null; date_debut?: string | null; duree_mois?: number | null;
  intensite?: string | null; mecanique?: string | null; renfo?: string | null;
  cote_min?: number | string | null; terrain_sl?: string | null; tapis?: string | null;
  jours_disponibles?: string[] | null; jour_sl?: string | null; freq_hebdo?: number | string | null;
  temps_cible?: string | null; distance_km?: number | string | null; dplus_m?: number | string | null; dmoins_m?: number | string | null;
};

export type ChampDuQuestionnaire = { champ: string; libelle: string; source: 'objectif' | 'profil' | 'coach'; facultatif?: true };
/**
 * Les champs du questionnaire du moteur, et d'où chacun vient aujourd'hui. `source` : où l'écran le prérempli ; « coach » : aucune donnée du site ne le
 * fournit (le profil de la fiche n'a pas `terrain_sl`, ni `renfo`), le coach le saisit.
 */
export const CHAMPS_DU_QUESTIONNAIRE: ChampDuQuestionnaire[] = [
  { champ: 'course_nom', libelle: LIBELLES_DES_CHAMPS.course_nom, source: 'objectif' },
  { champ: 'date_course', libelle: LIBELLES_DES_CHAMPS.date_course, source: 'objectif' },
  { champ: 'distance_km', libelle: LIBELLES_DES_CHAMPS.distance_km, source: 'objectif' },
  { champ: 'dplus_m', libelle: LIBELLES_DES_CHAMPS.dplus_m, source: 'objectif' },
  { champ: 'dmoins_m', libelle: LIBELLES_DES_CHAMPS.dmoins_m, source: 'objectif', facultatif: true },
  { champ: 'temps_cible', libelle: LIBELLES_DES_CHAMPS.temps_cible, source: 'objectif' },
  { champ: 'criteres.intensite', libelle: LIBELLES_DES_CHAMPS.intensite, source: 'profil' },
  { champ: 'criteres.mecanique', libelle: LIBELLES_DES_CHAMPS.mecanique, source: 'profil' },
  { champ: 'criteres.renfo', libelle: LIBELLES_DES_CHAMPS.renfo, source: 'coach', facultatif: true },
  { champ: 'cote_min', libelle: LIBELLES_DES_CHAMPS.cote_min, source: 'profil' },
  { champ: 'terrain_sl', libelle: LIBELLES_DES_CHAMPS.terrain_sl, source: 'coach' },
  { champ: 'tapis', libelle: LIBELLES_DES_CHAMPS.tapis, source: 'profil' },
  { champ: 'jours_disponibles', libelle: LIBELLES_DES_CHAMPS.jours_disponibles, source: 'profil' },
  { champ: 'freq_hebdo', libelle: LIBELLES_DES_CHAMPS.freq_hebdo, source: 'profil' },
  { champ: 'jour_sl', libelle: LIBELLES_DES_CHAMPS.jour_sl, source: 'profil' },
  { champ: 'sl_actuelle_min', libelle: LIBELLES_DES_CHAMPS.sl_actuelle_min, source: 'coach' },
  { champ: 'date_debut', libelle: LIBELLES_DES_CHAMPS.date_debut, source: 'coach' },
];

const plein = (v: unknown) => !(v === null || v === undefined || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length));
const premier = (...valeurs: unknown[]) => valeurs.find(plein);
const nombre = (v: unknown): number | null => {
  if (!plein(v)) return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/**
 * Le questionnaire du moteur pour un coaching. `manquants` : les champs obligatoires que ni le profil, ni l'objectif, ni le coach n'ont donnés
 * (`sl_actuelle_min` et `date_debut` n'y sont pas quand `pourLaSlMinimale`, qui ne lit pas la SL). `facultatifs` : ceux qui n'empêchent rien (le renfo).
 */
export function questionnaireDeCoaching(
  { profil, course, saisie = {}, pourLaSlMinimale = false }: { profil: ProfilDuDossier | null | undefined; course: CourseDeLObjectif; saisie?: SaisieDuCoach; pourLaSlMinimale?: boolean },
): { questionnaire: Record<string, unknown>; manquants: ChampDuQuestionnaire[]; facultatifs: ChampDuQuestionnaire[] } {
  const p = profil ?? {};
  const q: Record<string, unknown> = {};
  const mettre = (champ: string, v: unknown) => { if (plein(v)) q[champ] = v; };
  mettre('course_nom', typeof course.nom === 'string' ? course.nom.trim() : course.nom);
  mettre('date_course', course.date);
  mettre('distance_km', nombre(premier(saisie.distance_km, course.distance_km)));
  mettre('dplus_m', nombre(premier(saisie.dplus_m, course.dplus_m)));
  mettre('dmoins_m', nombre(premier(saisie.dmoins_m, course.dmoins_m)));
  if (course.gpx) q.gpx = course.gpx;
  mettre('temps_cible', premier(saisie.temps_cible, course.temps_cible));
  // Les critères : la fiche les garde sous `critere_intensite` et `critere_denivele` (le « mécanique » du moteur) ; le renfo n'y est pas.
  const criteres: Record<string, string> = {};
  const intensite = reponseDe(premier(saisie.intensite, p.critere_intensite));
  const mecanique = reponseDe(premier(saisie.mecanique, p.critere_denivele));
  const renfo = reponseDe(saisie.renfo);
  if (intensite) criteres.intensite = intensite;
  if (mecanique) criteres.mecanique = mecanique;
  if (renfo) criteres.renfo = renfo;
  if (Object.keys(criteres).length) q.criteres = criteres;
  const cote = lireCote(premier(saisie.cote_min, p.cote_min));
  if (cote !== null) q.cote_min = cote;
  mettre('terrain_sl', saisie.terrain_sl);
  mettre('tapis', premier(saisie.tapis, p.tapis));
  const jours = premier(saisie.jours_disponibles, p.jours_disponibles);
  if (Array.isArray(jours)) mettre('jours_disponibles', jours.map(String));
  mettre('freq_hebdo', nombre(premier(saisie.freq_hebdo, p.freq_hebdo)));
  mettre('jour_sl', premier(saisie.jour_sl, p.jour_sl));
  if (!pourLaSlMinimale) mettre('sl_actuelle_min', nombre(saisie.sl_actuelle_min));
  mettre('date_debut', saisie.date_debut);
  mettre('duree_mois', nombre(saisie.duree_mois));      // 796 : seulement quand le coach a choisi ; sinon le moteur prend le plan d'office
  const a = (c: ChampDuQuestionnaire) => {
    const [t, sous] = c.champ.split('.');
    return sous ? Boolean((q[t] as Record<string, unknown> | undefined)?.[sous]) : plein(q[c.champ]);
  };
  const lus = CHAMPS_DU_QUESTIONNAIRE.filter((c) => !(pourLaSlMinimale && c.champ === 'sl_actuelle_min'));
  return {
    questionnaire: q,
    manquants: lus.filter((c) => !c.facultatif && !a(c)),
    facultatifs: lus.filter((c) => c.facultatif && !a(c)),
  };
}
