/**
 * « MODIFIER LA COURSE DE L'OBJECTIF » (étape 7, lot 2a, décision du coach du 02/12/2026), côté serveur : le geste du coaché (lib/app/actionsEcriture.ts, modifierCourseObjectif) et
 * « Modifier l'objectif » du coach sur un objectif déjà démarré (app/app/coach/athletes/route.ts) passent par cette seule fonction, avec les mêmes garde-fous. Pas une action
 * serveur : l'auteur (`qui`) vient de la session, jamais du navigateur. Ce qui change et ce qui reste : lib/app/courseDeLObjectif.ts.
 */
import { API_URL, formatDepuisDistance, type ConfigPlan } from '@/lib/plan';
import { enTetesMoteur } from './cleMoteur';
import {
  avecLaNouvelleCourse, courseDuPlan, distanceChangee, lireLaSaisie, refusDeLaCourse, type AutreMajeure, type ParCourse, type SaisieCourse,
} from './courseDeLObjectif';
import { estPlanDeDemonstration, REFUS_DEMONSTRATION } from './demonstrationPorte';
import { objectifEcrit, prevenirCoach } from './ecriture';
import { moteurEstV9 } from './moteurEnLigne';
import { clientService } from './supabase';

export type ResultatCourse = { ok: boolean; message: string; par?: ParCourse };

const aujourdhuiParis = () => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());

// Ses autres objectifs majeurs (ceux de sa fiche, sans les saisons de fond) ; une lecture qui échoue n'en donne aucun.
async function autresMajeures(planId: string): Promise<AutreMajeure[]> {
  const service = clientService();
  const { data: lien } = await service.from('coaching').select('athlete_id').eq('plan_id', planId).maybeSingle();
  if (!lien?.athlete_id) return [];
  const { data: liens } = await service.from('coaching').select('plan_id').eq('athlete_id', lien.athlete_id);
  const ids = (liens ?? []).map((l) => l.plan_id as string).filter((id) => id !== planId);
  if (!ids.length) return [];
  const { data } = await service.from('plans').select('id, course_nom, course_date, parametres').in('id', ids);
  return (data ?? []).filter((p) => !(p.parametres as { fond?: unknown } | null)?.fond && p.course_date)
    .map((p) => ({ nom: String(p.course_nom ?? ''), date: String(p.course_date) }));
}

export async function modifierLaCourseDeLObjectif(planId: string, saisie: SaisieCourse, qui: { compteId: string | null; coachId: string | null }): Promise<ResultatCourse> {
  if (estPlanDeDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  const o = await objectifEcrit(planId);
  if (!o) return { ok: false, message: 'Objectif introuvable.' };
  // Un plan acheté reste figé (décision du coach du 02/12/2026 : le coaching seulement).
  if (!o.coache) return { ok: false, message: 'Un plan acheté reste tel quel : sa course ne se modifie pas.' };
  const par: ParCourse | null = qui.coachId && o.coachId === qui.coachId ? 'coach' : qui.compteId && o.compteAthlete === qui.compteId ? 'athlete' : null;
  if (!par) return { ok: false, message: 'Objectif introuvable.' };
  const tu = par === 'athlete';
  if (!(await moteurEstV9())) {
    return { ok: false, message: tu ? 'Ta course ne se modifie pas encore ici : demande à ton coach.' : 'Sous ce moteur, la course d’un objectif démarré ne change pas.' };
  }
  const service = clientService();
  const { data: ligne, error } = await service.from('plans').select('course_nom, course_date, intake, parametres, donnees').eq('id', planId).maybeSingle();
  if (error || !ligne) return { ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie dans un moment.' };
  // Une préparation arrêtée ne change plus (sans la migration du 05/11/2026, la lecture échoue et rien ne change).
  const { data: arret } = await service.from('plans').select('arretee_le').eq('id', planId).maybeSingle().then((r) => r, () => ({ data: null }));
  if ((arret as { arretee_le?: string | null } | null)?.arretee_le) return { ok: false, message: tu ? 'Ta préparation est arrêtée : elle ne change plus.' : 'Sa préparation est arrêtée : elle ne change plus.' };
  if ((ligne.parametres as { fond?: unknown } | null)?.fond) return { ok: false, message: 'Une saison de fond n’a pas de course à modifier.' };
  const avant = courseDuPlan(ligne);
  const lu = lireLaSaisie(saisie, avant, par);
  if ('message' in lu) return { ok: false, message: lu.message };
  const apres = lu.course;
  const secondaires = ((o.parametres.courses_secondaires ?? []) as { nom?: string; date: string }[]);
  const refus = refusDeLaCourse({ par, avant, apres, aujourdhui: aujourdhuiParis(), secondaires, autres: await autresMajeures(planId) });
  if (refus) return { ok: false, message: refus };
  // La distance change : son format se relit comme le questionnaire et la carte du coach le lisent (formatDepuisDistance, d'après /v1/config).
  let formatClair: string | undefined;
  if (distanceChangee(avant, apres)) {
    const config = await fetch(`${API_URL}/v1/config`, { cache: 'no-store', headers: enTetesMoteur() }).then((r) => (r.ok ? r.json() : null)).catch(() => null) as ConfigPlan | null;
    const format = config ? formatDepuisDistance(apres.distance_km, config) : '';
    if (!format) return { ok: false, message: 'Le service ne répond pas : réessaie dans un moment.' };
    apres.format = format;
    formatClair = config?.formats?.find((f) => f.code === format)?.nom;
  }
  const maj = avecLaNouvelleCourse(ligne, apres, { le: new Date().toISOString(), par }, formatClair);
  // La trame gardée pour l'affichage (« Mon plan ») se redemande au moteur avec la nouvelle course, comme après une course de préparation ajoutée ; l'état du moteur, l'entrée,
  // le départ et les semaines déjà écrites ne bougent pas : la suite change à la prochaine écriture.
  const { error: e } = await service.from('plans').update({ ...maj, trame: null }).eq('id', planId);
  if (e) {
    console.error(`Course de l’objectif ${planId} :`, e.message);
    return { ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie dans un moment.' };
  }
  if (tu) {
    await prevenirCoach(`Course de l’objectif modifiée : ${apres.nom}`,
      `Ton athlète a modifié la course de son objectif (avant : ${avant.nom}, le ${avant.date}) : ${apres.nom}, le ${apres.date}, ${apres.distance_km} km`
      + `${apres.dplus_m && !/^0+$/.test(apres.dplus_m) ? `, ${apres.dplus_m} m D+` : ''}, chrono visé ${apres.temps_cible}. Ses prochaines semaines en tiennent compte.`, o.coachId).catch(() => null);
  }
  return { ok: true, par, message: tu ? 'Course modifiée : elle compte à partir de ta prochaine semaine écrite.' : 'Course modifiée : elle compte à partir de sa prochaine semaine écrite, rien n’est remis à zéro.' };
}
