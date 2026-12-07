/**
 * LE PONT ENTRE L'APP D'UN COACHÉ ET SA FICHE (décision du coach du 07/12/2026, « si l'athlète rentre des données dans son app,
 * je veux qu'elles soient modifiées sur mon app coach et dans Nolio » ; décision du 02/12 : un dossier unique de l'athlète).
 * Un coaché garde ses tests dans son compte (profils_gratuits) ; sa fiche (athletes_coaches), que lit le coach et que Nolio reçoit, garde
 * ses repères. Deux sens, une seule règle, celle du 24/10/2026 : la valeur la plus récente l'emporte.
 *  - Il saisit un test : les valeurs plus récentes que celles de sa fiche y sont écrites (source « athlete »), puis ses zones partent
 *    dans son Nolio quand il a donné son accord de lecture.
 *  - Il ouvre son app : une valeur de sa fiche plus récente que son test (écrite par son coach ou lue dans son Nolio) remplace celle de
 *    son compte à l'affichage. Une fiche sans date ne remplace jamais un test daté.
 * Fonctions pures d'abord (testées), puis les deux accès à la base.
 */
import { revalidatePath } from 'next/cache';
import { accordDeLAthlete, ficheAthlete, marquerTestsLus } from './coaching';
import { modifierLesChamps } from './dossier';
import { zonesDeLaFicheVersNolio } from './ecriture';
import { changementsPourLaFiche, num, testsAvecLaFiche, type ReperesFiche } from './reperesFichePur';
import type { TestsGratuits } from './profilGratuit';
import { clientService } from './supabase';

// Les repères de la fiche d'un compte (lecture seule, côté serveur) ; null pour un compte sans fiche de coaché.
export { changementsPourLaFiche, testsAvecLaFiche };
export type { ReperesFiche };

export async function reperesDeLaFiche(compteId: string): Promise<(ReperesFiche & { id: string; coach_id: string }) | null> {
  try {
    const { data } = await clientService().from('athletes_coaches').select('*').eq('compte_id', compteId);
    const f = (data ?? []).find((x) => x.mode !== 'plan');
    if (!f) return null;
    return { id: String(f.id), coach_id: String(f.coach_id), vc_ms: num(f.vc_ms), d_prime_m: num(f.d_prime_m), fc_seuil1: num(f.fc_seuil1),
      v_seuil1_ms: num(f.v_seuil1_ms), fc_seuil2: num(f.fc_seuil2), reperes_sources: (f.reperes_sources ?? {}) as ReperesFiche['reperes_sources'] };
  } catch (e) {
    console.error('Repères de la fiche illisibles :', e instanceof Error ? e.message : e);
    return null;
  }
}

export type Pont = { fiche: boolean; ecrit: boolean; nolio: boolean };

// Le test d'un coaché vers sa fiche, puis ses zones vers son Nolio (avec son accord de lecture). Un échec n'empêche jamais l'enregistrement
// de son test : il est journalisé, et la nuit rattrape les zones.
export async function reperesVersLaFiche(compteId: string, tests: TestsGratuits): Promise<Pont> {
  const sans: Pont = { fiche: false, ecrit: false, nolio: false };
  try {
    const f = await reperesDeLaFiche(compteId);
    if (!f) return sans;
    const { maj, sources, lus } = changementsPourLaFiche(tests, f);
    if (!lus.length) return { fiche: true, ecrit: false, nolio: await accordDeLAthlete(f.coach_id, f.id) };
    const { error } = await modifierLesChamps(clientService(), f.id, { ...maj, reperes_sources: { ...f.reperes_sources, ...sources } }, 'athlete', compteId);
    if (error) {
      console.error(`Repères du coaché ${f.id} non rangés :`, error.message);
      return { fiche: true, ecrit: false, nolio: false };
    }
    const complete = await ficheAthlete(f.coach_id, f.id);
    if (complete) for (const [cle, resultat] of lus) await marquerTestsLus(complete, cle, resultat, 'athlete').catch(() => null);
    const accord = await accordDeLAthlete(f.coach_id, f.id);
    if (accord) await zonesDeLaFicheVersNolio(f.id).catch((e) => console.error(`Zones Nolio de ${f.id} :`, e instanceof Error ? e.message : e));
    revalidatePath('/app', 'layout');
    return { fiche: true, ecrit: true, nolio: accord };
  } catch (e) {
    console.error('Test du coaché vers sa fiche :', e instanceof Error ? e.message : e);
    return sans;
  }
}

// Un compte qui avait déjà ses tests (app gratuite) et prend un coaching : ses valeurs montent dans sa fiche à l'ouverture de son espace
// (décision du coach du 07/12/2026). Sa vitesse critique toujours ; ses FC et l'allure du test de la parole avec son consentement FC.
export async function testsDuCompteVersLaFiche(compteId: string): Promise<Pont> {
  try {
    const { jointesDuCompte } = await import('./demandesCoaching');
    const j = await jointesDuCompte(compteId);
    const tests: TestsGratuits = j.consentementFc ? j.tests : { ...(j.tests.vc ? { vc: j.tests.vc } : {}) } as TestsGratuits;
    return await reperesVersLaFiche(compteId, tests);
  } catch (e) {
    console.error('Tests du compte vers sa fiche :', e instanceof Error ? e.message : e);
    return { fiche: false, ecrit: false, nolio: false };
  }
}
