/**
 * LE PLAN D'UN COACHING : le préparer, le générer, le garder (21/12, 732 à 746). Côté serveur, sans interface : l'écran du coach
 * (components/app/coach) appelle ces fonctions (lib/app/actionsPlanCoaching.ts en est la porte, réservée au coach de l'athlète).
 *
 * Le moteur écrit le plan UNE fois (POST /v1/plan-coaching) ; il est gardé sur la ligne `plans` de l'objectif du coaché, sans rien
 * envoyer à Nolio (l'envoi est un autre geste du coach : planCoachingEnvoi.ts). Regénérer avant l'envoi remplace le brouillon ;
 * après l'envoi (ou pendant), le plan ne se touche plus. Voir planCoachingDonnees.ts pour la protection (740).
 */
import { jourParis } from '@/lib/apercu';
import { lireGpx } from './gpxV9';
import { SCHEMA_COACHING, STATUT_COACHING, type DonneesCoaching } from './planCoachingDonnees';
import {
  estUnRefus, genererPlanDeCoaching, questionnaireDeCoaching, slMinimaleDuCoaching,
  type ChampDuQuestionnaire, type CourseDeLObjectif, type ProfilDuDossier, type RefusCoach, type SaisieDuCoach,
} from './planCoachingMoteur';
import { clientService } from './supabase';

type Ligne = {
  id: string; compte_id: string; course_nom: string; course_date: string; schema: number; nolio_statut: string | null; nolio_athlete_id: string | null;
  demarre_le: string | null; intake: Record<string, unknown> | null; parametres: Record<string, unknown> | null; donnees: Record<string, unknown> | null;
};
export type LienDeCoaching = { plan: Ligne; athleteId: string; profil: ProfilDuDossier; nolioAthlete: string | null };

// ─── L'accès : le coach de cet objectif, et lui seul ──────────────────────────

/**
 * La ligne de l'objectif, si le coach `coachId` en est le coach (la ligne `coaching` relie l'objectif à l'athlète et à son coach). Un refus en clair sinon.
 * Même contrôle que les gestes du coach (lib/app/actionsEcriture.ts) : « Réservé au coach de cet objectif ».
 */
export async function objectifDuCoach(planId: string, coachId: string | null): Promise<LienDeCoaching | { erreur: string }> {
  const REFUS = { erreur: 'Réservé au coach de cet objectif.' };
  if (!coachId) return REFUS;
  const service = clientService();
  const { data: lien } = await service.from('coaching').select('athlete_id, coach_id').eq('plan_id', planId).maybeSingle();
  if (!lien?.athlete_id || lien.coach_id !== coachId) return REFUS;
  const { data: p, error } = await service.from('plans')
    .select('id, compte_id, course_nom, course_date, schema, nolio_statut, nolio_athlete_id, demarre_le, intake, parametres, donnees').eq('id', planId).maybeSingle();
  if (error || !p) return { erreur: 'Cet objectif est introuvable.' };
  const { data: a } = await service.from('athletes_coaches').select('profil, nolio_athlete_id').eq('id', lien.athlete_id).maybeSingle();
  let profil = (a?.profil ?? null) as ProfilDuDossier | null;
  if (!profil) {
    // Sans profil enregistré : celui de son dernier objectif (profilDeLaFiche), chargé seulement ici (il tire l'app entière).
    const { profilDeLaFiche } = await import('./profilEntrainement');
    profil = await profilDeLaFiche(String(lien.athlete_id));
  }
  return { plan: p as unknown as Ligne, athleteId: String(lien.athlete_id), profil, nolioAthlete: (a?.nolio_athlete_id ?? p.nolio_athlete_id ?? null) as string | null };
}

/** La course de l'objectif : ses réponses (`intake`), sinon son plan v1 ; jamais le plan du moteur d'un coaching (il en a une autre forme). */
export function courseDeLObjectif(p: Pick<Ligne, 'course_nom' | 'course_date' | 'intake' | 'donnees' | 'schema'> & { parametres?: Ligne['parametres'] }): CourseDeLObjectif {
  const i = p.intake ?? {};
  const v1 = p.schema === SCHEMA_COACHING ? null : ((p.donnees?.course ?? null) as Record<string, unknown> | null);
  const texte = (...v: unknown[]) => { const x = v.find((y) => y !== undefined && y !== null && String(y).trim() !== ''); return x === undefined ? null : (x as string | number); };
  // La trace de l'objectif, si le coach ou l'athlète l'a donnée (`parametres.champs.gpx`, lib/app/gpxV9.ts ; après la génération, les paramètres d'avant) :
  // elle part au moteur sans rien demander. Facultative : sans elle, ou sans dénivelé lisible, le plan part de la distance et du D+.
  const champs = ((p.parametres ?? (p.donnees as { parametres_avant?: unknown } | null)?.parametres_avant ?? null) as { champs?: { gpx?: unknown } } | null)?.champs;
  const lue = lireGpx(champs?.gpx ?? i.gpx);
  const gpx = lue && lue.montees.reduce((t, m) => t + m.dplus_m, 0) + Object.values(lue.dplus_par_pente).reduce((t, v) => t + v, 0) > 0 ? lue : null;
  return {
    nom: String(texte(i.course_nom, v1?.nom, p.course_nom) ?? ''), date: String(texte(i.date_course, v1?.date, p.course_date) ?? ''),
    distance_km: texte(i.distance_km, v1?.distance_km), dplus_m: texte(i.dplus_m, v1?.dplus_m), dmoins_m: texte(i.dmoins_m, v1?.dmoins_m),
    temps_cible: texte(i.temps_cible, v1?.temps_cible) as string | null,
    ...(gpx ? { gpx } : {}),
  };
}

// ─── Où en est le plan de cet objectif ──────────────────────────────────────

export type EtatDuPlanCoaching =
  | { etat: 'aucun' }
  | { etat: 'brouillon'; genere_le: string | null; date_debut: string; sl_actuelle_min: number | null; saisie: SaisieDuCoach | null; version: string | null; semaines: number | null }
  | { etat: 'envoye'; envoi: 'en_cours' | 'fait' };

/** `aucun` : pas encore généré ; `brouillon` : généré, rien dans Nolio (regénérable) ; `envoye` : l'envoi a commencé, plus rien ne l'écrase. */
export async function etatDuPlanDeCoaching(l: LienDeCoaching): Promise<EtatDuPlanCoaching> {
  const d = l.plan.donnees as Partial<DonneesCoaching> | null;
  if (l.plan.schema !== SCHEMA_COACHING || d?.coaching !== true) return { etat: 'aucun' };
  if (d.envoi?.etat) return { etat: 'envoye', envoi: d.envoi.etat };
  // Une pose peut exister sans que la ligne l'ait notée (coupure en plein envoi) : elle compte comme envoyé.
  const { data } = await clientService().from('nolio_envois').select('semaine').eq('plan_id', l.plan.id);
  if ((data ?? []).some((x) => String(x.semaine).startsWith('vendu:'))) return { etat: 'envoye', envoi: 'en_cours' };
  return { etat: 'brouillon', genere_le: d.genere_le ?? null, date_debut: String(d.date_debut ?? ''), sl_actuelle_min: typeof d.sl_actuelle_min === 'number' ? d.sl_actuelle_min : null,
    saisie: (d.saisie ?? null) as SaisieDuCoach | null, version: d.version_moteur ?? null, semaines: typeof d.nombre_de_semaines === 'number' ? d.nombre_de_semaines : null };
}

// ─── Préparer : ce que l'écran préremplit, ce qui manque, la SL minimale ────────────

export type FormulairePlanCoaching = {
  ok: true;
  // Le questionnaire du moteur tel qu'il partirait avec la saisie donnée (profil + objectif + coach).
  questionnaire: Record<string, unknown>;
  manquants: ChampDuQuestionnaire[]; facultatifs: ChampDuQuestionnaire[];
  course: CourseDeLObjectif; etat: EtatDuPlanCoaching;
  // La SL minimale du jour (moteur) ; calculée seulement quand rien ne manque d'autre que la SL d'aujourd'hui. `refus` : ce que le moteur refuse déjà.
  sl_minimale: { minutes: number | null; version: string | null } | null; refus: RefusCoach[];
};
export type Echec = { ok: false; message: string; refus?: RefusCoach[] };

/**
 * L'écran du plan : à chaque saisie, le questionnaire, ce qui manque et — dès que le moteur peut le calculer (il lui faut la date de départ et le terrain
 * des SL) — la SL minimale à proposer. `etat` dit si le plan existe déjà ou est parti.
 */
export async function preparerLePlanDeCoaching({ coachId, planId, saisie = {}, aujourdhui = jourParis() }:
  { coachId: string | null; planId: string; saisie?: SaisieDuCoach; aujourdhui?: string }): Promise<FormulairePlanCoaching | Echec> {
  const l = await objectifDuCoach(planId, coachId);
  if ('erreur' in l) return { ok: false, message: l.erreur };
  const course = courseDeLObjectif(l.plan);
  const { questionnaire, manquants, facultatifs } = questionnaireDeCoaching({ profil: l.profil, course, saisie });
  const etat = await etatDuPlanDeCoaching(l);
  const peutCalculer = !manquants.some((m) => m.champ !== 'sl_actuelle_min');
  let sl: FormulairePlanCoaching['sl_minimale'] = null;
  let refus: RefusCoach[] = [];
  if (peutCalculer && etat.etat !== 'envoye') {
    const r = await slMinimaleDuCoaching(questionnaireDeCoaching({ profil: l.profil, course, saisie, pourLaSlMinimale: true }).questionnaire, aujourdhui);
    if (estUnRefus(r)) refus = r.refus; else sl = r;
  }
  return { ok: true, questionnaire, manquants, facultatifs, course, etat, sl_minimale: sl, refus };
}

// ─── Générer et garder ──────────────────────────────────────────────────────

export type PlanGenere = { ok: true; regenere: boolean; date_debut: string; semaines: number; sl_actuelle_min: number | null; sl_minimale_min: number | null; version: string | null };

/**
 * Le moteur écrit le plan du coaching ; il est gardé sur la ligne de l'objectif : `donnees` = le plan (drapeau `coaching: true`), `parametres` = null,
 * `schema` = 101, `nolio_statut` = « coaching ». RIEN n'est envoyé à Nolio. Avant l'envoi, regénérer remplace le brouillon ; après l'envoi, refus.
 * Un objectif déjà lancé dans Nolio par l'ancienne écriture semaine par semaine (`demarre_le`) n'est pas converti : ses semaines posées existent déjà.
 */
export async function genererLePlanDeCoaching({ coachId, planId, saisie, aujourdhui = jourParis() }:
  { coachId: string | null; planId: string; saisie: SaisieDuCoach; aujourdhui?: string }): Promise<PlanGenere | Echec> {
  const l = await objectifDuCoach(planId, coachId);
  if ('erreur' in l) return { ok: false, message: l.erreur };
  const p = l.plan;
  const etat = await etatDuPlanDeCoaching(l);
  if (etat.etat === 'envoye') return { ok: false, message: 'Ce plan est déjà parti dans Nolio : il ne se regénère plus. Retouche-le à la main, dans Nolio.' };
  if (p.schema !== SCHEMA_COACHING && p.demarre_le) return { ok: false, message: 'Cet objectif est déjà lancé dans Nolio avec l’ancienne écriture, semaine par semaine : il n’est pas converti en plan de coaching.' };
  const course = courseDeLObjectif(p);
  const { questionnaire, manquants } = questionnaireDeCoaching({ profil: l.profil, course, saisie });
  if (manquants.length) {
    return { ok: false, message: `Il manque : ${manquants.map((m) => m.libelle).join(', ')}.`,
      refus: manquants.map((m) => ({ code: 'reponse_manquante', champ: m.champ, libelle: m.libelle, message: `Il manque ${m.libelle}.` })) };
  }
  const r = await genererPlanDeCoaching(questionnaire, aujourdhui);
  if (estUnRefus(r)) return { ok: false, message: r.texte, refus: r.refus };
  const plan = r.plan as Record<string, unknown> & { date_debut?: string; semaines?: unknown[]; sl_actuelle_min?: number; sl_minimale_min?: number | null; course?: { nom?: string; date?: string } };
  // Les paramètres de l'écriture d'avant se gardent (une fois) : le plan de coaching les remplace, rien ne se perd.
  const avant = (p.donnees as { parametres_avant?: unknown } | null)?.parametres_avant ?? (p.schema === SCHEMA_COACHING ? null : p.parametres);
  const donnees = { ...plan, coaching: true, genere_le: aujourdhui, version_moteur: r.version, saisie,
    ...(avant ? { parametres_avant: avant } : {}) } as Record<string, unknown>;
  const { error } = await clientService().from('plans').update({
    donnees, parametres: null, schema: SCHEMA_COACHING, nolio_statut: STATUT_COACHING, version_moteur: r.version,
    ...(plan.date_debut ? { debut_plan: plan.date_debut } : {}),
  }).eq('id', planId);
  if (error) throw new Error(`plans : ${error.message}`);
  return { ok: true, regenere: p.schema === SCHEMA_COACHING, date_debut: String(plan.date_debut ?? ''), semaines: plan.semaines?.length ?? 0,
    sl_actuelle_min: plan.sl_actuelle_min ?? null, sl_minimale_min: plan.sl_minimale_min ?? null, version: r.version };
}
