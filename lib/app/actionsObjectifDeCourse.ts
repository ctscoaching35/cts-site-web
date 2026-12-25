'use server';
/**
 * « GÉNÉRER SON PLAN » DEPUIS UNE COURSE À VENIR (coach, 25/12/2026) : l'objectif se crée tout seul à partir de la course et du profil, puis l'écran de génération
 * s'ouvre ; plus de long questionnaire. Seulement au clic. L'ancien moteur n'est pas appelé : la ligne ne porte que la course (schéma du coaching, donc ni l'app de
 * l'athlète ni aucun passage automatique ne la lisent) et les réponses du coureur ; le plan, lui, vit dans plans_coaching. Recliquer rouvre l'objectif existant.
 */
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { ficheAthlete, quitterLAttenteDuProfil, reponsesSansLaCourse } from './coaching';
import { courseNolio, type CourseNolio } from './coursesNolio';
import { courseDeSonApp } from './coursesDeSonApp';
import { demonstrationCoachOuverte } from './demonstrationCoachPorte';
import { lienDuPlan } from './ecranPlanCoaching';
import { coachConnecte } from './nolio';
import { SCHEMA_COACHING } from './planCoachingDonnees';
import { clientService } from './supabase';

export type EtatCreation = { message: string } | null;

export async function ouvrirLePlanDeLaCourse(athleteId: string, courseId: string, _e: EtatCreation): Promise<EtatCreation> {
  if (demonstrationCoachOuverte()) return { message: 'Démonstration : rien ne s’enregistre.' };
  const coach = await coachConnecte();
  const a = coach ? await ficheAthlete(coach.compteId, athleteId) : null;
  if (!coach || !a) return { message: 'Coaché introuvable.' };
  const course: CourseNolio | null = await (courseId.startsWith('app_')
    ? (a.compte_id ? courseDeSonApp(a.compte_id, courseId) : Promise.resolve(null))
    : (a.nolio_athlete_id ? courseNolio(a.nolio_athlete_id, courseId) : Promise.resolve(null))).catch(() => null);
  if (!course) return { message: 'Je n’ai pas pu lire cette course. Réessaie dans un moment.' };
  const aujourdhui = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  if (course.date < aujourdhui) return { message: 'Cette course est passée.' };
  const service = clientService();

  // Déjà un objectif à cette date (hors saison de fond) : on le rouvre, pas de doublon.
  const memeJour = a.objectifs.filter((o) => o.course_date === course.date).map((o) => o.plan_id);
  if (memeJour.length) {
    const { data } = await service.from('plans').select('id, parametres').in('id', memeJour);
    const deja = (data ?? []).find((p) => !(p.parametres as { fond?: unknown } | null)?.fond);
    if (deja) redirect(lienDuPlan(String(deja.id)));
  }

  // Les réponses du coureur, celles de son dernier objectif, sans la course ni sa trace.
  const dernier = a.objectifs[a.objectifs.length - 1];
  const { data: avant } = dernier ? await service.from('plans').select('intake').eq('id', dernier.plan_id).maybeSingle() : { data: null };
  const { gpx: _gpx, ...reponses } = reponsesSansLaCourse(avant?.intake ?? {});
  const texte = (v: unknown) => (v === null || v === undefined ? '' : String(v));
  const intake = { ...reponses, course_nom: course.nom, date_course: course.date, distance_km: texte(course.distance_km),
    dplus_m: texte(course.dplus_m), dmoins_m: texte(course.dmoins_m), temps_cible: texte(course.chrono) };
  const donnees = { schema: SCHEMA_COACHING, coaching: true, athlete: { nom: a.nom }, semaines: [],
    course: { nom: course.nom, date: course.date, distance_km: course.distance_km, dplus_m: course.dplus_m, temps_cible: course.chrono } };
  const { data: plan, error } = await service.from('plans').insert({
    compte_id: coach.compteId, coach_id: coach.compteId, course_nom: course.nom, course_date: course.date, debut_plan: aujourdhui,
    schema: SCHEMA_COACHING, donnees, intake, parametres: { champs: {}, courses_secondaires: [] },
  }).select('id').single();
  if (error || !plan) return { message: 'L’enregistrement n’a pas abouti. Réessaie.' };
  const { error: lien } = await service.from('coaching').insert({ plan_id: plan.id, coach_id: coach.compteId, athlete_nom: a.nom, athlete_id: a.id });
  if (lien) {
    await service.from('plans').delete().eq('id', plan.id);
    return { message: 'L’enregistrement n’a pas abouti. Réessaie.' };
  }
  await quitterLAttenteDuProfil(coach.compteId, a.id);
  revalidatePath(`/app/coach/athlete/${a.id}`);
  revalidatePath('/app/coach');
  redirect(lienDuPlan(plan.id));
}
