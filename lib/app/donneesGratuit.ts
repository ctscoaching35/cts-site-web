/**
 * Ce que garde le compte gratuit, lu avec sa session (les règles de la base ne lui montrent que ses lignes). Sans la
 * table (migration pas encore collée), le profil reste vide.
 */
import { clientServeur } from './supabase';
import { testsSurs, type TestsGratuits } from './profilGratuit';
import { testsAvecLaFiche } from './reperesFichePur';

// accordDonne : la case cochée et datée dans son compte, la seule qu'exige l'enregistrement (actionsGratuit). La fiche d'un
// coaché ouvre ses fiches de course (consentementFc) sans valoir cette case : sinon le formulaire la cachait et
// l'enregistrement la demandait (31/12/2026).
export type ProfilGarde = { tests: TestsGratuits; consentementFc: boolean; accordDonne: boolean; liste: boolean };

export async function profilDuCompteGratuit(compteId: string): Promise<ProfilGarde> {
  const { data, error } = await (await clientServeur()).from('profils_gratuits')
    .select('tests, consentement_fc_le, liste_email_le').eq('compte_id', compteId).maybeSingle();
  if (error) console.error('Profil gratuit illisible :', error.message);
  // Un coaché (07/12/2026) : une valeur plus récente de sa fiche (son coach, son Nolio) remplace celle de son compte.
  const fiche = await import('./reperesDeLaFiche').then((m) => m.reperesDeLaFiche(compteId)).catch(() => null);
  return {
    tests: testsAvecLaFiche(testsSurs(data?.tests), fiche),
    // La FC venue de la fiche (son coach, son Nolio) est déjà dans le dossier de son coach : pas d'accord à redonner pour
    // qu'elle serve à sa fiche de course (09/12/2026 : le profil la montrait, la fiche la laissait en « — »).
    accordDonne: Boolean(data?.consentement_fc_le),
    consentementFc: Boolean(data?.consentement_fc_le) || fiche?.fc_seuil1 != null || fiche?.fc_seuil2 != null, liste: Boolean(data?.liste_email_le),
  };
}
