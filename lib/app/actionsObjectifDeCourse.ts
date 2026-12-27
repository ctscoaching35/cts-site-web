'use server';
/**
 * « GÉNÉRER SON PLAN » DEPUIS UNE COURSE À VENIR (coach, 25/12/2026) : l'objectif se crée tout seul à partir de la course et du profil, puis l'écran de génération
 * s'ouvre ; le long questionnaire ne s'ouvre que s'il manque une réponse. Seulement au clic. L'objectif est celui du questionnaire (mêmes réponses préremplies, même
 * chemin) : le coaché le voit dans son app, avec sa fiche de course. Recliquer rouvre l'objectif existant.
 */
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { champsVides, intakePourApi, type Champs } from '@/lib/plan';
import { ficheAthlete, questionnairePrerempli } from './coaching';
import { courseNolio, type CourseNolio } from './coursesNolio';
import { courseDeSonApp } from './coursesDeSonApp';
import { demonstrationCoachOuverte } from './demonstrationCoachPorte';
import { lienDuPlan } from './ecranPlanCoaching';
import { coachConnecte } from './nolio';
import { envoyerAuFormulaire } from './objectifParLeFormulaire';
import { semaineReprise } from './sesCourses';
import { clientService } from './supabase';

export type EtatCreation = { message: string; formulaire?: string } | null;

export async function ouvrirLePlanDeLaCourse(athleteId: string, courseId: string, _e: EtatCreation, form?: FormData): Promise<EtatCreation> {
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

  // Ce que le questionnaire prérempli enverrait : son profil, sa charge lue, la semaine de son objectif en cours, et la course.
  const suite = await questionnairePrerempli(coach.compteId, a.id);
  const enCours = a.objectifs.find((o) => o.course_date >= aujourdhui);
  const { data: avant } = enCours ? await service.from('plans').select('parametres').eq('id', enCours.plan_id).maybeSingle() : { data: null };
  const { gpx: _gpx, ...reponses } = { ...suite?.initial, ...semaineReprise((avant?.parametres as { champs?: Record<string, unknown> } | null)?.champs) } as Record<string, unknown>;
  const texte = (v: unknown) => (v === null || v === undefined ? '' : String(v));
  // Ce que la course n'a pas, le coach l'a saisi sur sa carte (27/12/2026), sans passer par le long questionnaire.
  const saisi = (cle: string, lu: unknown) => texte(lu) || String(form?.get(cle) ?? '').trim();
  const c = { ...champsVides, ...(reponses as Partial<Champs>), nom: a.nom, email: coach.email, duree_mois: 'auto', coupure: '',
    course_nom: course.nom, date_course: course.date, distance_km: saisi('distance_km', course.distance_km), dplus_m: saisi('dplus_m', course.dplus_m),
    dmoins_m: texte(course.dmoins_m),
    temps_cible: saisi('chrono', course.chrono) } as Champs;
  c.niveau = c.niveau || 'intermediaire';
  const r = await envoyerAuFormulaire({ intake: intakePourApi(c), athlete_id: a.id });
  // Une réponse manque (chrono, jour de sortie longue…) ou le moteur refuse : le questionnaire, déjà rempli, la demande.
  if (!r.page) {
    // Profil connu : jamais le long questionnaire (27/12/2026) ; la phrase du refus, et le chemin vers son profil s'il manque une réponse.
    const message = r.message ?? 'L’enregistrement n’a pas abouti. Réessaie.';
    if (!suite?.profilConnu) return { message, formulaire: `/app/coach/nouveau?athlete=${a.id}&course=${encodeURIComponent(courseId)}` };
    return { message, ...(/obligatoire|manque/i.test(message) ? { formulaire: `/app/coach/athlete/${a.id}#geste-profil` } : {}) };
  }
  revalidatePath(`/app/coach/athlete/${a.id}`);
  revalidatePath('/app/coach');
  redirect(`${r.page}/generer`);
}
