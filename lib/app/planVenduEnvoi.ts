/**
 * L'ENVOI ENTIER D'UN PLAN ACHETÉ DANS LE NOLIO DE L'ACHETEUR (lot 3b ; 386, 444, 688, 689). Rien ne s'écrit tant que
 * Nolio n'a pas accepté l'athlète (`nolio_statut` « actif », règle du 04/11/2026) ni avant que le plan soit écrit.
 *
 * LONG ET REPRENABLE : plusieurs centaines d'appels, des fonctions limitées à 300 s. Chaque pose est notée dans
 * `nolio_envois` (une ligne « vendu:S<n> » par semaine) : juste avant l'appel en « tentative », puis avec son
 * identifiant. Une reprise (le webhook, le passage de la nuit) ne refait que ce qui manque ; une tentative sans réponse
 * (coupure, Nolio muet) se cherche d'abord dans Nolio avant d'être reposée. Un quota (429), une panne (5xx, réseau) ou
 * un refus d'accès (401, 403) arrête proprement ; le passage de la nuit reprend.
 *
 * RIEN NE SE SUPPRIME CHEZ L'ACHETEUR (677, 688), sauf ce que le site a lui-même posé quand l'acheteur corrige ses réponses
 * avant le début et que son plan est réécrit (coach, 29/12/2026 : `remplacer`, ci-dessous). Un bandeau déjà posé sur la semaine
 * (409) : le sien est gardé, le nôtre n'est pas posé. Pas la chaîne d'adaptation ni les crons du coaching.
 */
import { jourParis } from '@/lib/apercu';
import { compteDuCoach, rangerAcheteurVendu, retirerDeNolio } from './ecriture';
import { appelNolio, listeNolio, moiNolio, refusNolio, type ReponseNolio } from './nolio';
import { majVendu } from './planVenduBase';
import { SCHEMA_VENDU, type DonneesVendu } from './planVenduDonnees';
import { estPlanDeCoaching, sansPlansDeCoaching } from './planCoachingDonnees';
import { signalerIncidentAchat } from './rangement';
import { monterRenfo } from './renfoNolio';
import { clientService } from './supabase';
import { empreinte, empreinteSeance, envoyerAvecRepli, texteSimple } from './trameNolio';

// Course à pied : le sport de la compétition d'un plan de trail, celui du moteur (moteur/nolio.py, SPORT_TRAIL).
const SPORT_TRAIL = 'spt_YprHS7jgV5vdsz0';
export const CHEMINS = { seance: 'planned/trainings/', note: 'planned/notes/', cycle: 'planned/cycles/', course: 'planned/competitions/' } as const;
type Genre = keyof typeof CHEMINS;
const PREFIXE = 'vendu:';
const VERROU = `${PREFIXE}verrou`;
// Au-delà, le verrou d'une fonction coupée se reprend (300 s au plus par fonction).
const VERROU_MS = 6 * 60_000;
export const BUDGET_ENVOI_MS = 220_000;

// Une pose dans Nolio, telle qu'on la garde. cibles : les métriques que la séance porte ; contenu : son empreinte sans les
// valeurs que Nolio calcule (empreinteDeCibles).
export type Pose = { jour_id: string; nolio_id: string | null; genre?: Genre; revision?: string | null; contenu?: string;
  cibles?: string[];
  // texte : la description posée (707, lib/app/planVenduNutrition.ts) ; laissee : le texte non posé sur une séance retouchée.
  texte?: string; laissee?: string; tentative?: true; deja?: true; erreur?: true;
  // Les corrections du moteur dans un plan de coaching (planCoachingCorrections.ts) : `moteur`, ce que le moteur écrivait pour la séance
  // que Nolio porte ; `ecartee`, une séance nouvelle qu'on ne pose pas ; `retrouvee`, une pose relue dans Nolio après une coupure.
  moteur?: { nolio: Record<string, unknown>; sans_test?: Record<string, string> }; ecartee?: true; retrouvee?: true };

type Corps = Record<string, unknown>;
export type Element = { id: string; genre: Genre; date: string; corps: Corps; metriques?: string[] };
export type SemaineVendue = { numero: number; nolio?: { cycle: Corps | null;
  seances: { id: string; famille: string; metriques: string[]; sans_test?: Record<string, string>; nolio: Corps }[];
  notes: { moment: string; note: Corps | null }[] } };
export type PlanVendu = { course: { nom: string; date: string; distance_km: number; dplus_m: number }; semaines: SemaineVendue[] };

// ─── Les cibles (689) ──────────────────────────────────────────────────────

type Cible = { type?: string; metric?: string; value?: unknown; value_max?: unknown; unit?: unknown };
type Noeud = Corps & { targets?: Cible[]; steps?: Noeud[] };

// Les valeurs que l'app a, en métriques du moteur.
export function metriquesDisponibles(p: { vc_ms: number | null; fc_seuil2: number | null }): Set<string> {
  return new Set([...(p.vc_ms ? ['VITESSECRITIQUERUNNING'] : []), ...(p.fc_seuil2 ? ['FCSEUIL2'] : [])]);
}

// Chaque étape garde son RPE ; une métrique sans valeur dans l'app est retirée ; une étape sans rien : « sans cible ».
export function filtrerCibles(workout: unknown, dispo: Set<string>): unknown {
  if (!Array.isArray(workout)) return workout;
  return (workout as Noeud[]).map((n) => {
    if (Array.isArray(n.steps)) return { ...n, steps: filtrerCibles(n.steps, dispo) };
    if (!Array.isArray(n.targets)) return n;
    const gardees = n.targets.filter((c) => c.type !== 'metric' || dispo.has(String(c.metric)));
    return { ...n, targets: gardees.length ? gardees : [{ type: 'no_target' }] };
  });
}

// 714 : tant que l'app n'a pas la valeur d'un test, la ligne du moteur ferme la description de la séance ; elle part avec
// l'arrivée de la cible. La clé absente (plan écrit avant) : aucune ligne.
export function avecLignesSansTest(corps: Corps, sansTest: Record<string, string> | undefined, dispo: Set<string>): Corps {
  const lignes = Object.entries(sansTest ?? {}).filter(([m]) => !dispo.has(m)).map(([, ligne]) => ligne).join('');
  return lignes ? { ...corps, description_html: `${String(corps.description_html ?? '')}${lignes}` } : corps;
}

// L'empreinte d'une séance, sans les valeurs que Nolio calcule d'un pourcentage (elles changent avec les zones).
export function empreinteDeCibles(seance: Corps): string {
  const sans = (liste: unknown): unknown => (Array.isArray(liste) ? (liste as Noeud[]).map((n) => ({
    ...n, ...(Array.isArray(n.steps) ? { steps: sans(n.steps) } : {}),
    ...(Array.isArray(n.targets) ? { targets: n.targets.map((c) => (c.type === 'metric' ? { ...c, value: undefined, value_max: undefined, unit: undefined } : c)) } : {}),
  })) : liste);
  return empreinteSeance({ ...seance, workout: sans(seance.workout) });
}

// La description d'une séance, en clair et sans ses blancs : ce que l'acheteur lit, quelle que soit la forme rendue par Nolio.
export const empreinteDeTexte = (s: Corps): string =>
  texteSimple(String(s.description_html || s.description || '')).replace(/\s+/g, ' ').trim();

// ─── Les repères de l'app ──────────────────────────────────────────────────

export async function profilDeLApp(compteId: string) {
  const { data, error } = await clientService().from('profils_gratuits').select('tests').eq('compte_id', compteId).maybeSingle();
  if (error) throw new Error(`profils_gratuits : ${error.message}`);
  const { profilDesTests, testsSurs } = await import('./profilGratuit');
  return profilDesTests(testsSurs(data?.tests));
}

// ─── Ce qui part, dans l'ordre ─────────────────────────────────────────────

// Les éléments d'une semaine, à partir d'aujourd'hui (un athlète qui accepte en retard ne reçoit pas le passé).
export function elementsDeLaSemaine(s: SemaineVendue, dispo: Set<string>, aujourdhui: string): Element[] {
  const n = s.nolio;
  if (!n) return [];
  const elements: Element[] = [];
  if (n.cycle && String(n.cycle.date_end) >= aujourdhui)
    elements.push({ id: `S${s.numero}:cycle`, genre: 'cycle', date: String(n.cycle.date_start), corps: n.cycle });
  for (const x of n.seances) {
    const corps = avecLignesSansTest({ ...x.nolio, workout: filtrerCibles(x.nolio.workout, dispo) }, x.sans_test, dispo);
    elements.push({ id: x.id, genre: 'seance', date: String(x.nolio.date_start), corps, metriques: x.metriques.filter((m) => dispo.has(m)) });
  }
  for (const x of n.notes) {
    if (!x.note) continue;
    const date = String(x.note.date_start);
    elements.push({ id: `S${s.numero}:note:${date}:${x.moment}`, genre: 'note', date, corps: x.note });
  }
  return elements.filter((e) => e.genre === 'cycle' || e.date >= aujourdhui);
}

// La course du plan, une compétition dans Nolio.
export const elementCourse = (c: PlanVendu['course']): Element => ({ id: `course:${c.date}`, genre: 'course', date: c.date, corps: {
  name: c.nom, event: c.nom, date_start: c.date, sport: SPORT_TRAIL, goal_type: 'a',
  distance: { value: c.distance_km, unit: 'km' }, elevation_gain: { value: c.dplus_m, unit: 'm' },
} });

// ─── Les appels ────────────────────────────────────────────────────────────

class Arret extends Error {
  // tentative : la pose a peut-être eu lieu (coupure, 5xx).
  quota: boolean;
  tentative: boolean;
  constructor(message: string, quota: boolean, tentative: boolean) { super(message); this.quota = quota; this.tentative = tentative; }
}

const destinataire = async (usr: string) => ({ usr, moi: (await moiNolio()).id === usr });
type Dest = Awaited<ReturnType<typeof destinataire>>;
export const requete = (d: Dest) => (d.moi ? '' : `?athlete=${d.usr}`);

export async function poser(d: Dest, e: Element): Promise<Pose | { erreur: string }> {
  let r: ReponseNolio;
  try {
    r = await envoyerAvecRepli(e.corps, (c) => appelNolio('POST', CHEMINS[e.genre], d.moi ? c : { ...c, athletes: [d.usr] }));
  } catch (x) {
    throw new Arret(x instanceof Error ? x.message : String(x), false, true);
  }
  const quoi = `${e.genre === 'seance' ? 'la séance' : e.genre === 'note' ? 'la note' : e.genre === 'cycle' ? 'le bandeau' : 'la course'} du ${e.date}`;
  if (r.statut === 429) throw new Arret(refusNolio(r, quoi), true, false);
  if (r.statut === 401 || r.statut === 403) throw new Arret(refusNolio(r, quoi), false, false);
  if (r.statut >= 500) throw new Arret(refusNolio(r, quoi), false, true);
  // 688 : un bandeau déjà posé sur la semaine reste, le nôtre ne part pas, et rien n'est supprimé.
  if (e.genre === 'cycle' && r.statut === 409) return { jour_id: e.id, nolio_id: null, genre: 'cycle', deja: true };
  if (r.statut !== 201 && r.statut !== 200) return { erreur: refusNolio(r, quoi) };
  return posee(e, String(r.corps?.id ?? ''), r.corps);
}

function posee(e: Element, id: string, rendu: Corps | null): Pose {
  if (e.genre === 'seance') {
    return { jour_id: e.id, nolio_id: id, revision: (rendu?.revision as string) ?? null,
      contenu: empreinteDeCibles(rendu && Array.isArray(rendu.workout) ? rendu : e.corps), cibles: e.metriques ?? [],
      texte: empreinteDeTexte(rendu?.description_html || rendu?.description ? rendu : e.corps) };
  }
  return { jour_id: e.id, nolio_id: id, genre: e.genre, revision: empreinte(rendu ?? e.corps) };
}

// Une pose tentée et restée sans réponse : est-elle dans Nolio ? Son nom et sa date le disent.
async function retrouver(d: Dest, e: Element): Promise<Pose | null> {
  const params = new URLSearchParams({ date_from: e.date, date_to: e.date });
  if (!d.moi) params.set('athlete', d.usr);
  const liste = await listeNolio<Corps & { id: string }>(`${CHEMINS[e.genre]}?${params}${e.genre === 'seance' ? '&with_revision=true' : ''}`);
  const x = liste.find((y) => y.name === e.corps.name && String(y.date_start ?? '').slice(0, 10) === e.date);
  return x ? posee(e, x.id, x) : null;
}

// ─── Le verrou et les lignes ───────────────────────────────────────────────

export async function prendreLeVerrou(planId: string, coachId: string): Promise<boolean> {
  const service = clientService();
  const maintenant = new Date().toISOString();
  const { error } = await service.from('nolio_envois').insert({ plan_id: planId, semaine: VERROU, coach_id: coachId, seances: [], envoye_le: maintenant });
  if (!error) return true;
  if (error.code !== '23505') throw new Error(`nolio_envois : ${error.message}`);
  const { data } = await service.from('nolio_envois').select('envoye_le').eq('plan_id', planId).eq('semaine', VERROU).maybeSingle();
  if (!data || Date.now() - Date.parse(String(data.envoye_le)) < VERROU_MS) return false;
  const { data: repris } = await service.from('nolio_envois').update({ envoye_le: maintenant })
    .eq('plan_id', planId).eq('semaine', VERROU).eq('envoye_le', data.envoye_le).select('semaine');
  return Boolean(repris?.length);
}
// Une ligne de la base, pas de Nolio.
export async function rendreLeVerrou(planId: string) {
  await clientService().from('nolio_envois').delete().eq('plan_id', planId).eq('semaine', VERROU);
}

export async function lireLesPoses(planId: string): Promise<Map<string, Pose[]>> {
  const { data, error } = await clientService().from('nolio_envois').select('semaine, seances').eq('plan_id', planId);
  if (error) throw new Error(`nolio_envois : ${error.message}`);
  return new Map((data ?? []).filter((x) => String(x.semaine).startsWith(PREFIXE) && x.semaine !== VERROU)
    .map((x) => [String(x.semaine), (x.seances ?? []) as Pose[]]));
}

export async function garderLesPoses(planId: string, coachId: string, cle: string, poses: Pose[]) {
  const { error } = await clientService().from('nolio_envois').upsert({
    plan_id: planId, semaine: cle, coach_id: coachId, seances: poses, envoye_le: new Date().toISOString(),
  });
  if (error) throw new Error(`nolio_envois : ${error.message}`);
}

export type LignePlanVendu = { id: string; compte_id: string; course_date: string; nolio_statut: string | null;
  nolio_athlete_id: string | null; donnees: DonneesVendu };
export async function lirePlanVendu(planId: string): Promise<LignePlanVendu | null> {
  const { data, error } = await clientService().from('plans').select('id, compte_id, course_date, nolio_statut, nolio_athlete_id, donnees, schema')
    .eq('id', planId).maybeSingle();
  if (error) throw new Error(`plans : ${error.message}`);
  // Jamais un plan de coaching (740) : sa lecture et son envoi ont leur propre chemin (planCoachingEnvoi.ts), au clic du coach.
  return data && data.schema === SCHEMA_VENDU && !estPlanDeCoaching(data) ? (data as unknown as LignePlanVendu) : null;
}
export async function noterLEnvoi(p: LignePlanVendu, envoi: NonNullable<DonneesVendu['vendu']['envoi']>) {
  p.donnees = await majVendu(p.id, { envoi });
}

async function prevenir(planId: string, quoi: string, texte: string, cadre: Cadre = CADRE_VENDU) {
  await signalerIncidentAchat(`vendu:${planId}:${quoi}`, `Plan CTS : ${cadre.sujet} n’arrive pas dans Nolio`, `${cadre.libelle} ${planId} : ${texte}`)
    .catch((e) => console.error(`Incident du plan ${planId} :`, e instanceof Error ? e.message : e));
}

// ─── L'envoi ───────────────────────────────────────────────────────────────

/**
 * Ce qui change entre l'envoi d'un plan acheté et celui du plan d'un coaching (planCoachingEnvoi.ts) : où se lit la ligne, où se note l'envoi, quel
 * athlète est prêt, quelles valeurs de l'app portent les cibles, d'où part l'envoi, et si l'acheteur rejoint le groupe « Plans CTS ». Le reste
 * (verrou, poses reprenables, recherche d'une pose sans réponse, jamais un DELETE) est le même.
 */
export type Cadre = {
  sujet: string; libelle: string; inconnu: string; pasPret: string;
  lire: (planId: string) => Promise<LignePlanVendu | null>;
  noter: (p: LignePlanVendu, envoi: NonNullable<DonneesVendu['vendu']['envoi']>) => Promise<void>;
  pret: (p: LignePlanVendu) => boolean;
  dispo: (p: LignePlanVendu) => Promise<Set<string>>;
  plancher: (p: LignePlanVendu, aujourdhui: string) => string;
  ranger: boolean;
};
export const CADRE_VENDU: Cadre = {
  sujet: 'un plan acheté', libelle: 'Le plan acheté', inconnu: 'pas un plan acheté', pasPret: 'pas encore dans l’équipe Nolio',
  lire: lirePlanVendu,
  noter: async (p, envoi) => { await noterLEnvoi(p, envoi); },
  pret: (p) => p.nolio_statut === 'actif' && Boolean(p.nolio_athlete_id),
  dispo: async (p) => metriquesDisponibles(await profilDeLApp(p.compte_id)),
  plancher: (_p, aujourdhui) => aujourdhui,
  ranger: true,
};

export type BilanEnvoi = { plan: string; quoi: string; erreur?: string; poses?: number };

// Retire du Nolio de l'acheteur les séances, notes et bandeaux que le site a posés (à partir de demain), puis oublie ces
// poses ; la course reste. Rend ce qui n'a pas pu partir, ou null.
async function remplacer(planId: string, p: LignePlanVendu): Promise<string | null> {
  const lignes = [...await lireLesPoses(planId)].filter(([cle]) => cle !== `${PREFIXE}course`);
  const envois = lignes.map(([semaine, seances]) => ({ semaine, seances }));
  const soucis = await retirerDeNolio(planId, { ecrit: { nolioAthlete: p.nolio_athlete_id as string, envois, plan: { course: { date: p.course_date } } } });
  if (soucis.length) return soucis.join(' ; ');
  const sansReponse = lignes.flatMap(([, x]) => x).filter((x) => x.tentative).length;
  if (sansReponse) await prevenir(planId, 'remplacement', `${sansReponse} envoi(s) resté(s) sans réponse de Nolio : regarde son calendrier, il peut y avoir un doublon.`);
  for (const [cle] of lignes) {
    const { error } = await clientService().from('nolio_envois').delete().eq('plan_id', planId).eq('semaine', cle);
    if (error) throw new Error(`nolio_envois : ${error.message}`);
  }
  return null;
}

/** Envoie ce qui manque du plan `planId`, dans le temps `budgetMs`. Rien pour un plan pas écrit ou un athlète pas accepté. */
export async function envoyerPlanVendu(planId: string, { budgetMs = BUDGET_ENVOI_MS, aujourdhui = jourParis() } = {}): Promise<BilanEnvoi> {
  const debut = Date.now();
  // Sa stratégie gardée avant l'envoi : le texte à jour part d'emblée (707).
  const { mettreAJourLaNutrition } = await import('./planVenduNutrition');
  await mettreAJourLaNutrition(planId, { budgetMs, aujourdhui })
    .catch((e) => console.error(`Nutrition du plan ${planId} :`, e instanceof Error ? e.message : e));
  const r = await envoyerCeQuiManque(planId, budgetMs - (Date.now() - debut), aujourdhui);
  // Tout est posé et il a déjà fait des tests : ses zones partent aussi (un échec se rattrape la nuit).
  if (r.quoi === 'envoyé') {
    const { mettreAJourLesCibles } = await import('./planVenduCibles');
    await mettreAJourLesCibles(planId, { budgetMs: budgetMs - (Date.now() - debut), aujourdhui })
      .catch((e) => console.error(`Zones du plan ${planId} :`, e instanceof Error ? e.message : e));
  }
  return r;
}

/** L'envoi entier, reprenable, d'un plan lu et noté selon le `cadre` (par défaut un plan acheté). */
export async function envoyerCeQuiManque(planId: string, budgetMs: number, aujourdhui: string, cadre: Cadre = CADRE_VENDU): Promise<BilanEnvoi> {
  const debut = Date.now();
  const p = await cadre.lire(planId);
  const bilan = (quoi: string, plus: Partial<BilanEnvoi> = {}) => ({ plan: planId, quoi, ...plus });
  if (!p) return bilan(cadre.inconnu);
  if (p.donnees.vendu.arretee_le) return bilan('préparation arrêtée');
  if (!p.donnees.vendu.plan) return bilan('plan pas encore écrit');
  if (!cadre.pret(p) || !p.nolio_athlete_id) return bilan(cadre.pasPret);
  if (p.course_date < aujourdhui) return bilan('course passée');
  if (p.donnees.vendu.envoi?.etat === 'fait' && !p.donnees.vendu.remplacer) return bilan('déjà envoyé');
  const coachId = await compteDuCoach();
  if (!coachId) throw new Error('compte du coach introuvable');
  if (!await prendreLeVerrou(planId, coachId)) return bilan('envoi déjà en cours');
  let poses = 0;
  let erreurs = 0;
  try {
    // Le plan réécrit (réponses corrigées) : ce que le site avait posé est retiré, puis tout repart.
    const aRemplacer = (await cadre.lire(planId))?.donnees.vendu.remplacer;
    if (aRemplacer) {
      const soucis = await remplacer(planId, p);
      if (soucis) return bilan('à reprendre (retrait de l’ancien plan)', { erreur: soucis });
      // Corrigées encore pendant le retrait : on recommencera.
      if ((await cadre.lire(planId))?.donnees.vendu.remplacer !== aRemplacer) return bilan('à reprendre (réponses changées)');
      p.donnees = await majVendu(planId, { remplacer: null, envoi: { etat: 'en_cours' } });
    }
    const plan = (await cadre.lire(planId))?.donnees.vendu.plan as unknown as PlanVendu;
    const d = await destinataire(p.nolio_athlete_id);
    const dispo = await cadre.dispo(p);
    const depuis = cadre.plancher(p, aujourdhui);
    const faites = await lireLesPoses(planId);
    if (!p.donnees.vendu.envoi) await cadre.noter(p, { etat: 'en_cours' });

    // La course, une compétition dans Nolio, sauf s'il en a déjà une ce jour-là.
    const course = faites.get(`${PREFIXE}course`)?.[0];
    if (!course || course.tentative || course.erreur) {
      const c = plan.course;
      const params = new URLSearchParams({ date_from: c.date, date_to: c.date });
      if (!d.moi) params.set('athlete', d.usr);
      const deja = await listeNolio<{ id: string }>(`planned/competitions/?${params}`);
      let pose: Pose = { jour_id: `course:${c.date}`, nolio_id: null, genre: 'course', deja: true };
      if (!deja.length) {
        const r = await poser(d, elementCourse(c));
        if ('nolio_id' in r) { pose = r; poses += 1; } else { pose = { jour_id: `course:${c.date}`, nolio_id: null, genre: 'course', erreur: true }; erreurs += 1; await prevenir(planId, 'course', r.erreur as string, cadre); }
      }
      await garderLesPoses(planId, coachId, `${PREFIXE}course`, [pose]);
    }

    // Les exercices du renfo, nommés par le moteur : la bibliothèque lue une fois pour tout le plan.
    const semaines = plan.semaines.map((s) => ({ cle: `${PREFIXE}S${s.numero}`, elements: elementsDeLaSemaine(s, dispo, depuis) }));
    const aFaire = (cle: string, id: string) => { const x = faites.get(cle)?.find((y) => y.jour_id === id); return !x || x.tentative || x.erreur; };
    const renfos = semaines.flatMap((s) => s.elements.filter((e) => e.genre === 'seance' && String(e.id).endsWith(':renfo') && aFaire(s.cle, e.id)));
    if (renfos.length) {
      const montes = new Map((await monterRenfo(renfos.map((e) => ({ id: e.id, nolio: e.corps })))).map((x) => [x.id, x.nolio as Corps]));
      for (const e of renfos) e.corps = montes.get(e.id) ?? e.corps;
    }

    for (const s of semaines) {
      const ligne = [...(faites.get(s.cle) ?? [])];
      for (const e of s.elements) {
        const i = ligne.findIndex((x) => x.jour_id === e.id);
        const avant = ligne[i];
        if (avant && !avant.tentative && !avant.erreur) continue;
        if (Date.now() - debut > budgetMs) return bilan('à reprendre (temps écoulé)', { poses });
        // Arrêtée pendant l'envoi : plus rien ne part.
        const maintenant = (await cadre.lire(planId))?.donnees.vendu;
        if (maintenant?.arretee_le) return bilan('préparation arrêtée', { poses });
        if (maintenant?.remplacer) return bilan('à reprendre (réponses changées)', { poses });
        const ecrire = async (x: Pose) => {
          const j = ligne.findIndex((y) => y.jour_id === e.id);
          if (j < 0) ligne.push(x); else ligne[j] = x;
          await garderLesPoses(planId, coachId, s.cle, ligne);
        };
        if (avant?.tentative) {
          const retrouvee = await retrouver(d, e);
          if (retrouvee) { await ecrire({ ...retrouvee, retrouvee: true }); continue; }
        }
        await ecrire({ jour_id: e.id, nolio_id: null, tentative: true });
        let r: Pose | { erreur: string };
        try {
          r = await poser(d, e);
        } catch (x) {
          if (x instanceof Arret && !x.tentative) await ecrire({ jour_id: e.id, nolio_id: null, erreur: true });
          throw x;
        }
        if ('jour_id' in r) {
          await ecrire(r);
          if (!r.deja) poses += 1;
        } else {
          await ecrire({ jour_id: e.id, nolio_id: null, erreur: true });
          erreurs += 1;
          await prevenir(planId, 'refus', `${r.erreur} Les autres éléments partent ; ${cadre.ranger ? 'le site réessaie celui-là chaque nuit' : 'relance l’envoi pour réessayer celui-là'}.`, cadre);
        }
      }
    }
    // P2, P3 : le groupe « Plans CTS » et sa sortie de l'équipe après la course, sans rien retirer.
    if (cadre.ranger) await rangerAcheteurVendu(planId).catch((e) => console.error(`Groupe du plan ${planId} :`, e instanceof Error ? e.message : e));
    await cadre.noter(p, { ...p.donnees.vendu.envoi, etat: erreurs ? 'en_cours' : 'fait', erreurs: erreurs || undefined });
    return bilan(erreurs ? 'envoyé, avec des refus' : 'envoyé', { poses });
  } catch (x) {
    const raison = x instanceof Error ? x.message : String(x);
    if (x instanceof Arret && x.quota) return bilan('à reprendre (quota Nolio)', { poses, erreur: raison });
    await prevenir(planId, 'arret', cadre.ranger ? `l’envoi s’est arrêté (${raison}). Le site reprend chaque nuit ; rien n’est posé en double.` : `l’envoi s’est arrêté (${raison}). Rien n’est posé en double : relance l’envoi depuis l’app coach.`, cadre);
    return bilan('arrêté', { poses, erreur: raison });
  } finally {
    await rendreLeVerrou(planId);
  }
}

/** Le passage de la nuit : les envois pas finis, puis les repères entrés depuis (lib/app/planVenduCibles.ts). */
export async function envoyerLesPlansVendus(budgetMs = BUDGET_ENVOI_MS, aujourdhui = jourParis()): Promise<BilanEnvoi[]> {
  const debut = Date.now();
  const { data, error } = await clientService().from('plans').select('id, schema, donnees, nolio_statut').eq('schema', SCHEMA_VENDU)
    .eq('nolio_statut', 'actif').gte('course_date', aujourdhui);
  if (error) throw new Error(`plans achetés : ${error.message}`);
  const { mettreAJourLesCibles } = await import('./planVenduCibles');
  const { mettreAJourLaNutrition } = await import('./planVenduNutrition');
  const comptes: BilanEnvoi[] = [];
  for (const p of sansPlansDeCoaching(data)) {
    const reste = budgetMs - (Date.now() - debut);
    const v = (p.donnees as DonneesVendu).vendu;
    if (!v.plan) continue;
    if (reste <= 0) { comptes.push({ plan: String(p.id), quoi: 'remis à la nuit suivante' }); continue; }
    try {
      if (v.envoi?.etat !== 'fait' || v.remplacer) comptes.push(await envoyerPlanVendu(String(p.id), { budgetMs: reste, aujourdhui }));
      else {
        const n = await mettreAJourLaNutrition(String(p.id), { budgetMs: reste, aujourdhui });
        if (n) comptes.push(n);
        const r = await mettreAJourLesCibles(String(p.id), { budgetMs: reste, aujourdhui });
        if (r) comptes.push(r);
      }
    } catch (e) {
      comptes.push({ plan: String(p.id), quoi: 'envoi en échec', erreur: e instanceof Error ? e.message : String(e) });
    }
  }
  return comptes;
}
