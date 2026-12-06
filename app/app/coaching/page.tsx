import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import FormulaireCoaching from '@/components/app/FormulaireCoaching';
import { pageGratuite } from '@/lib/app/accesGratuit';
import { reponsesSures } from '@/lib/app/coachingRegles';
import { clientServeur, supabaseConfigure } from '@/lib/app/supabase';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { gratuitOuvert } from '@/lib/app/gratuit';

// Le titre seulement quand l'app gratuite est ouverte pour cette visite : en mode « coupe », la page est introuvable et
// son titre ne transparaît pas (le titre par défaut, comme toute adresse inexistante).
export async function generateMetadata(): Promise<Metadata> {
  return (await gratuitOuvert()) ? { title: 'Demander le coaching' } : {};
}
export const dynamic = 'force-dynamic';

// « Demander le coaching » (app gratuite, lot A2 ; maquette du 16/11/2026, décisions du coach du même jour) : passe par un compte,
// dont le code par e-mail prouve l'adresse. Un visiteur est envoyé vers « Me connecter », puis revient ici. Un compte déjà
// coaché (ou un acheteur) est renvoyé à son accueil par pageGratuite : il ne voit pas ce formulaire. Ce que l'app sait déjà
// (expérience, tests, courses) n'est pas redemandé.
export default async function Coaching({ searchParams }: { searchParams: Promise<{ compte?: string }> }) {
  const acces = await pageGratuite();
  // Un coaché n'a plus rien à demander (coach, 06/12/2026) : son accueil.
  if (acces.coache) redirect('/app');
  // La démonstration (développement seulement) : ?compte=1 montre le formulaire, avec des courses inventées ; l'envoi n'y fait rien.
  if (!supabaseConfigure() && demonstrationOuverte() && (await searchParams).compte === '1') {
    return (
      <FormulaireCoaching email="alex@demonstration.test" experienceConnue={null} envoyeeLe={null} demande={null} />
    );
  }
  if (acces.cas === 'visiteur' || !acces.compteId) redirect('/app/me-connecter?suite=/app/coaching');
  const supabase = await clientServeur();
  const { data: d } = await supabase.from('demandes_coaching').select('reponses, sante, consentement_sante_le, telephone, moments, envoyee_le, statut')
    .eq('compte_id', acces.compteId).maybeSingle();
  return (
        <FormulaireCoaching
          email={acces.email}
          experienceConnue={null}
          envoyeeLe={d ? String(d.envoyee_le) : null}
          demande={d ? {
            reponses: reponsesSures(d.reponses), sante: d.sante ?? null, consentementSante: Boolean(d.consentement_sante_le),
            telephone: String(d.telephone ?? ''), moments: Array.isArray(d.moments) ? d.moments.filter((m: unknown): m is string => typeof m === 'string') : [],
          } : null} />
  );
}
