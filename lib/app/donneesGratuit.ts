/**
 * Ce que garde le compte gratuit, lu avec sa session (les règles de la base ne lui montrent que ses lignes). Sans la
 * table (migration pas encore collée), le profil reste vide.
 */
import { clientServeur } from './supabase';
import { testsSurs, type TestsGratuits } from './profilGratuit';
import { testsAvecLaFiche } from './reperesFichePur';

export type ProfilGarde = { tests: TestsGratuits; consentementFc: boolean; liste: boolean };

export async function profilDuCompteGratuit(compteId: string): Promise<ProfilGarde> {
  const { data, error } = await (await clientServeur()).from('profils_gratuits')
    .select('tests, consentement_fc_le, liste_email_le').eq('compte_id', compteId).maybeSingle();
  if (error) console.error('Profil gratuit illisible :', error.message);
  // Un coaché (07/12/2026) : une valeur plus récente de sa fiche (son coach, son Nolio) remplace celle de son compte.
  const fiche = await import('./reperesDeLaFiche').then((m) => m.reperesDeLaFiche(compteId)).catch(() => null);
  return {
    tests: testsAvecLaFiche(testsSurs(data?.tests), fiche),
    consentementFc: Boolean(data?.consentement_fc_le), liste: Boolean(data?.liste_email_le),
  };
}
