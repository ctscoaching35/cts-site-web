/**
 * LE DOSSIER UNIQUE DE L'ATHLÈTE, étape 2 (décision du coach du 02/12/2026) : toute écriture d'un champ du dossier sur la fiche
 * (`athletes_coaches`) passe par la fonction SQL `modifier_dossier`, qui change le champ ET le trace dans `dossier_historique`,
 * d'un seul geste. Rien n'est tracé si la valeur ne change pas. La fonction est réservée au service_role : on l'appelle avec
 * `clientService()`. Les colonnes qui ne sont pas des champs du dossier (nom, programmation, questionnaires…) s'écrivent comme avant.
 *
 * Un appel par champ. Le profil : toujours le champ « profil » en entier (la fonction refuse « profil.<clé> » sur un profil vide).
 */
import type { SupabaseClient } from '@supabase/supabase-js';

export type ParDossier = 'athlete' | 'coach' | 'dimanche' | 'nolio' | 'demande' | 'site' | 'reprise';
export type ErreurDossier = { message: string } | null;

// Les colonnes de la fiche que la fonction accepte (le profil entier compris).
export const CHAMPS_DU_DOSSIER = ['profil', 'fc_seuil1', 'fc_seuil2', 'vc_ms', 'd_prime_m', 'v_seuil1_ms',
  'reperes_sources', 'semaine_reponse', 'semaine_forcee', 'notes_coach'] as const;
const CHAMPS = new Set<string>(CHAMPS_DU_DOSSIER);

// D'un objet de colonnes à mettre à jour, la liste (champ, valeur) de celles qui sont des champs du dossier, dans l'ordre ;
// le reste (nom, programmation, questionnaires…) n'en fait pas partie. Une valeur `undefined` est ignorée ; `null` vide le champ.
export function champsDuDossier(colonnes: Record<string, unknown>): [string, unknown][] {
  return Object.entries(colonnes).filter(([cle, valeur]) => CHAMPS.has(cle) && valeur !== undefined);
}

// Un champ : la fonction SQL change et trace. Renvoie `{ error }` comme une écriture ordinaire.
export async function modifierDossier(service: Pick<SupabaseClient, 'rpc'>, athleteId: string, champ: string, valeur: unknown,
  par: ParDossier, compteId?: string | null): Promise<{ error: ErreurDossier }> {
  const { error } = await service.rpc('modifier_dossier', {
    p_athlete: athleteId, p_champ: champ, p_valeur: valeur === undefined ? null : valeur, p_par: par, p_compte: compteId ?? null,
  });
  return { error: error ? { message: error.message } : null };
}

// Plusieurs champs d'un coup : un appel par champ, dans l'ordre, arrêté au premier échec (son erreur est rendue).
export async function modifierLesChamps(service: Pick<SupabaseClient, 'rpc'>, athleteId: string, colonnes: Record<string, unknown>,
  par: ParDossier, compteId?: string | null): Promise<{ error: ErreurDossier }> {
  for (const [champ, valeur] of champsDuDossier(colonnes)) {
    const r = await modifierDossier(service, athleteId, champ, valeur, par, compteId);
    if (r.error) return r;
  }
  return { error: null };
}

// La dernière réponse du dimanche, au format du dossier (`semaine_reponse`) : seules les clés dont on dispose, sans valeur vide.
export type SemaineReponse = {
  le: string; jours?: string[] | null; jour_sl?: string | null; nb_seances?: number | null; fatigue?: boolean;
  arret?: string | null; semaines_arret?: number; reprise_douleur?: string; feu_vert?: string; signale?: boolean;
};
export function semaineReponse(le: string, d: {
  jours?: string[] | null; jour_sl?: string | null; nb_seances?: number | null; fatigue?: boolean | null; fatigue_oui?: boolean | null;
  arret?: string | null; semaines_arret?: number | null; reprise_douleur?: string | null; feu_vert?: string | null; signale?: boolean | null;
}): SemaineReponse {
  const fatigue = d.fatigue ?? d.fatigue_oui;
  const garde = (v: unknown) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);
  const cles: [string, unknown][] = [['jours', d.jours], ['jour_sl', d.jour_sl], ['nb_seances', d.nb_seances], ['fatigue', fatigue],
    ['arret', d.arret], ['semaines_arret', d.semaines_arret], ['reprise_douleur', d.reprise_douleur], ['feu_vert', d.feu_vert], ['signale', d.signale || null]];
  return { le, ...Object.fromEntries(cles.filter(([, v]) => garde(v))) } as SemaineReponse;
}

// L'athlète d'un plan (un coaché : la ligne `coaching`) ; null pour un acheteur ou si la lecture échoue.
export async function athleteDuPlan(service: Pick<SupabaseClient, 'from'>, planId: string): Promise<string | null> {
  try {
    const { data } = await service.from('coaching').select('athlete_id').eq('plan_id', planId).maybeSingle();
    return data?.athlete_id ? String(data.athlete_id) : null;
  } catch { return null; }
}

// Sa réponse du dimanche, rangée dans le dossier (`semaine_reponse`, tracée « dimanche », datée de `le`) : le seul endroit du code qui l'écrit pour un plan.
// Rien n'est écrit sans une vraie réponse (la version seule n'en est pas une) ni pour un acheteur ; jamais une raison d'échec (l'erreur est journalisée).
export async function garderLaReponseDuDimanche(service: Pick<SupabaseClient, 'from' | 'rpc'>, planId: string, le: string,
  reponses: { version?: string; jours?: string[]; jour_sl?: string; nb_seances?: number; fatigue_oui?: boolean; arret?: string; semaines_arret?: number;
    reprise_douleur?: string; feu_vert?: string; signaler?: boolean } | null | undefined): Promise<void> {
  if (!reponses || !Object.keys(reponses).some((k) => k !== 'version')) return;
  try {
    const athlete = await athleteDuPlan(service, planId);
    if (!athlete) return;
    const { error } = await modifierDossier(service, athlete, 'semaine_reponse', semaineReponse(le, {
      jours: reponses.jours, jour_sl: reponses.jour_sl, nb_seances: reponses.nb_seances, fatigue: reponses.fatigue_oui, arret: reponses.arret,
      semaines_arret: reponses.semaines_arret, reprise_douleur: reponses.reprise_douleur, feu_vert: reponses.feu_vert, signale: reponses.signaler }), 'dimanche');
    if (error) console.error(`Sa réponse de ${planId} non rangée dans le dossier :`, error.message);
  } catch (e) {
    console.error(`Sa réponse de ${planId} non rangée dans le dossier :`, e instanceof Error ? e.message : e);
  }
}

/**
 * ÉTAPE 3 : LA CARTE D'IDENTITÉ DE L'ATHLÈTE (espace du coach). La fiche et, pour chaque champ, sa dernière modification (la vue
 * `dossier_dernieres` : qui, quand). Niveau A du coach (02/12/2026) : la date et l'auteur seulement, pas la liste des changements.
 */
export type DerniereModif = { par: ParDossier; le: string };
export type DossierLu = {
  fiche: {
    id: string; nom: string; mode: 'coaching' | 'plan'; nolio_athlete_id: string | null; cree_le: string | null; profil: Record<string, string | string[]> | null;
    fc_seuil1: number | null; fc_seuil2: number | null; vc_ms: number | null; d_prime_m: number | null; v_seuil1_ms: number | null;
    reperes_sources: Record<string, { le: string; source: string }>; semaine_reponse: SemaineReponse | null; repondu_le?: string | null;
    // Les notes du coach : pour son seul écran. Ne jamais les mettre dans ce qu'une page de l'athlète lit ou envoie au navigateur.
    notes_coach: string | null;
  };
  dernieres: Record<string, DerniereModif>;
};

// Les colonnes lues, nommées une à une : jamais `select('*')`, pour que les notes n'aillent nulle part sans qu'on l'ait voulu.
const COLONNES_DU_DOSSIER = 'id, nom, mode, nolio_athlete_id, cree_le, profil, fc_seuil1, fc_seuil2, vc_ms, d_prime_m, v_seuil1_ms, reperes_sources, semaine_reponse, notes_coach';

// Côté serveur seulement, avec le client de service. L'appelant a déjà vérifié que la fiche est au coach (ficheAthlete).
// null si la lecture échoue (par exemple sans la migration du dossier).
export async function lireDossier(service: Pick<SupabaseClient, 'from'>, athleteId: string): Promise<DossierLu | null> {
  try {
    const { data: a, error } = await service.from('athletes_coaches').select(COLONNES_DU_DOSSIER).eq('id', athleteId).maybeSingle();
    if (error || !a) return null;
    const { data: lignes } = await service.from('dossier_dernieres').select('champ, par, le').eq('athlete_id', athleteId);
    const dernieres: Record<string, DerniereModif> = {};
    for (const l of (lignes ?? []) as { champ: string; par: ParDossier; le: string }[]) dernieres[String(l.champ)] = { par: l.par, le: String(l.le) };
    const f = a as unknown as Record<string, unknown>;
    return {
      fiche: {
        id: String(f.id), nom: String(f.nom ?? ''), mode: f.mode === 'plan' ? 'plan' : 'coaching',
        nolio_athlete_id: f.nolio_athlete_id ? String(f.nolio_athlete_id) : null, cree_le: f.cree_le ? String(f.cree_le) : null,
        profil: (f.profil ?? null) as DossierLu['fiche']['profil'],
        fc_seuil1: (f.fc_seuil1 ?? null) as number | null, fc_seuil2: (f.fc_seuil2 ?? null) as number | null,
        vc_ms: (f.vc_ms ?? null) as number | null, d_prime_m: (f.d_prime_m ?? null) as number | null,
        v_seuil1_ms: (f.v_seuil1_ms ?? null) as number | null,
        reperes_sources: (f.reperes_sources ?? {}) as DossierLu['fiche']['reperes_sources'],
        semaine_reponse: (f.semaine_reponse ?? null) as SemaineReponse | null,
        notes_coach: typeof f.notes_coach === 'string' ? f.notes_coach : null,
      },
      dernieres,
    };
  } catch { return null; }
}

// La dernière modification d'un champ. Une clé du profil (« profil.cote_min ») : la plus récente entre le profil entier (« profil »,
// écrit à chaque enregistrement) et sa propre ligne (« profil.cote_min », la reprise initiale). Jamais modifié : undefined.
export function derniereModif(dernieres: Record<string, DerniereModif>, champ: string): DerniereModif | undefined {
  const cles = champ.startsWith('profil.') ? ['profil', champ] : [champ];
  return cles.map((c) => dernieres[c]).filter(Boolean).sort((x, y) => String(y.le).localeCompare(String(x.le)))[0];
}

const QUI: Record<ParDossier, string> = {
  athlete: 'par lui', coach: 'par toi', dimanche: 'par son dimanche', nolio: 'lu dans Nolio', demande: 'par sa demande',
  site: 'par le site', reprise: 'repris de l’ancienne fiche',
};
// « 03/12 », à Paris ; vide si la date ne se lit pas.
export function jourMois(le: string): string {
  const t = new Date(le);
  if (!le || Number.isNaN(t.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit' }).format(t);
}
// Le texte court sous une valeur : « modifié le 03/12 par lui », « lu dans Nolio le 03/12 », « repris de l’ancienne fiche le 03/12 ».
export function etiquetteModif(m: { par: string; le: string } | null | undefined): string {
  if (!m) return '';
  const qui = QUI[m.par as ParDossier];
  if (!qui) return '';
  const jour = jourMois(m.le);
  return m.par === 'nolio' || m.par === 'reprise' ? `${qui}${jour ? ` le ${jour}` : ''}` : `modifié${jour ? ` le ${jour}` : ''} ${qui}`;
}

// Les notes du coach (« Ce que tu décides »), enregistrées par le dossier. La fiche doit être à ce coach : sinon rien n'est écrit.
// Texte libre, 4 000 signes au plus ; vide : les notes s'effacent.
export const NOTES_MAX = 4000;
export async function noterPourLeCoach(service: Pick<SupabaseClient, 'from' | 'rpc'>, coachId: string, athleteId: string, texte: string,
  compteId?: string | null): Promise<{ ok: boolean; message: string }> {
  const { data: fiche } = await service.from('athletes_coaches').select('id').eq('id', athleteId).eq('coach_id', coachId).maybeSingle();
  if (!fiche) return { ok: false, message: 'Athlète introuvable.' };
  const net = texte.trim();
  if (net.length > NOTES_MAX) return { ok: false, message: `Tes notes sont trop longues : ${NOTES_MAX} signes au plus.` };
  const { error } = await modifierDossier(service, athleteId, 'notes_coach', net === '' ? null : net, 'coach', compteId ?? coachId);
  return error ? { ok: false, message: 'Les notes ne se sont pas enregistrées. Réessaie dans un moment.' } : { ok: true, message: 'Notes enregistrées.' };
}
