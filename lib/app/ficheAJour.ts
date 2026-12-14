/**
 * Écrire une fiche modifiée, et la tenir à jour avec les repères du profil (14/12/2026). Côté serveur, avec la session du
 * compte (chacun ne touche que ses lignes). Ce fichier n'est PAS une action serveur : il prend un compte en paramètre.
 */
import { nomDeLaCourse, reperesDuProfil, tempsViseSecondes, type Dossier, type EntreesDossier, type ReponseCourseLibre } from './courseLibre';
import { profilDuCompteGratuit } from './donneesGratuit';
import { recalculerFiche, reperesOntChange, saisieDeLaFiche } from './ficheRecalcul';
import { clientServeur } from './supabase';

export async function ecrireFiche(compteId: string, id: string, entrees: EntreesDossier, reponse: ReponseCourseLibre): Promise<string | null> {
  const { error } = await (await clientServeur()).from('courses_gratuites').update({
    nom: nomDeLaCourse(reponse), course_date: reponse.course.date, temps_vise_s: tempsViseSecondes(reponse),
    distance_km: reponse.course.distance_km, dplus_m: Math.round(reponse.course.dplus_m), resultat: { entrees, reponse },
    maj_le: new Date().toISOString(),
  }).eq('id', id).eq('compte_id', compteId);
  return error?.message ?? null;
}

// Le moteur ne fait pas attendre la page : passé ce délai, la fiche s'affiche telle qu'elle était.
export const appelBref: typeof fetch = (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(8000) });

// À l'ouverture d'une fiche à venir : des repères nouveaux (test, Nolio, coach) s'y reportent, sans bouton.
export async function ficheAvecSesReperes(compteId: string, id: string, dossier: Dossier): Promise<Dossier> {
  const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  if (dossier.reponse.course.date < jour) return dossier;
  try {
    const garde = await profilDuCompteGratuit(compteId);
    const reperes = reperesDuProfil(garde.tests, garde.consentementFc);
    if (!reperesOntChange(dossier, reperes)) return dossier;
    const r = await recalculerFiche(dossier, saisieDeLaFiche(dossier), reperes, null, appelBref);
    if (!r.ok) return dossier;
    const erreur = await ecrireFiche(compteId, id, r.entrees, r.reponse);
    if (erreur) console.error('Repères reportés sur la fiche, non gardés :', erreur);
    return { ...dossier, entrees: r.entrees, reponse: r.reponse };
  } catch (e) {
    console.error('Repères non reportés sur la fiche :', e instanceof Error ? e.message : e);
    return dossier;
  }
}
