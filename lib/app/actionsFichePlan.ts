'use server';
/**
 * « Ouvrir ma fiche » sur la page « Ton plan » de l'acheteur (18/12/2026) : la fiche de la course de son plan s'ouvre ; sans
 * fiche à cette date, elle se crée d'abord d'après ses réponses de l'achat, avec les repères de son profil, comme le
 * formulaire d'une nouvelle course (sans trace : il l'ajoute dans la fiche). Avec la session du compte : chacun n'ouvre
 * et ne crée que les siennes.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { lireAcces } from './acces';
import type { EtatDossier } from './actionsCourses';
import { allegerReponse, appelerCourseLibre, construireDemande, reperesDuProfil } from './courseLibre';
import { profilDuCompteGratuit } from './donneesGratuit';
import { ficheDeLaCourse, saisieDuPlan, type FicheALaDate } from './ficheDuPlanPur';
import { planAcheteDuCompte } from './planVenduCompte';
import { rangerDossier } from './rangerDossier';
import { clientServeur } from './supabase';

const ECHEC = 'Ta fiche n’a pas pu s’ouvrir. Réessaie dans un moment.';
// Le moteur peut se réveiller : on lui laisse le temps, sans faire attendre sans fin.
const appelPatient: typeof fetch = (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(20000) });

export async function ouvrirLaFicheDuPlan(planId: string): Promise<EtatDossier> {
  const acces = await lireAcces();
  if (acces.cas !== 'gratuit' || !acces.compteId) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  let id: string | null = null;
  try {
    const plan = await planAcheteDuCompte(planId);
    if (!plan) return { ok: false, message: ECHEC };
    const saisie = saisieDuPlan(plan);
    const { data, error } = await (await clientServeur()).from('courses_gratuites').select('id, nom, strategie, maj_le')
      .eq('compte_id', acces.compteId).eq('course_date', plan.course_date);
    if (error) throw new Error(`courses_gratuites : ${error.message}`);
    id = ficheDeLaCourse((data ?? []) as FicheALaDate[], saisie.nom);
    if (!id) {
      const garde = await profilDuCompteGratuit(acces.compteId);
      const demande = construireDemande(saisie, { reperes: reperesDuProfil(garde.tests, garde.consentementFc) });
      const r = await appelerCourseLibre(demande, null, appelPatient);
      if (!r.ok) return { ok: false, message: r.message };
      const range = await rangerDossier(acces.compteId, acces.email,
        { entrees: { ...demande, trace: false }, reponse: allegerReponse(r.reponse), strategie: null });
      if (!range.ok) return range;
      id = range.id;
      revalidatePath('/app', 'layout');
    }
  } catch (e) {
    console.error('La fiche de course du plan :', e instanceof Error ? e.message : e);
    return { ok: false, message: ECHEC };
  }
  redirect(`/app/courses/${id}`);
}
