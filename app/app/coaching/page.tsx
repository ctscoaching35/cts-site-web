import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import FormulaireCoaching, { type CourseDuCompte } from '@/components/app/FormulaireCoaching';
import { pageGratuite } from '@/lib/app/accesGratuit';
import { reponsesSures } from '@/lib/app/coachingRegles';
import { coursesPourCoaching } from '@/lib/app/coursesPourCoaching';
import { clientServeur, supabaseConfigure } from '@/lib/app/supabase';
import { coursesDeDemonstration } from '@/lib/app/demonstrationSaison';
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
const jourCourt = (iso: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
  .format(new Date(`${iso}T12:00:00Z`)).replace(/^1 /, '1er ');

export default async function Coaching({ searchParams }: { searchParams: Promise<{ compte?: string }> }) {
  const acces = await pageGratuite();
  // La démonstration (développement seulement) : ?compte=1 montre le formulaire, avec des courses inventées ; l'envoi n'y fait rien.
  if (!supabaseConfigure() && demonstrationOuverte() && (await searchParams).compte === '1') {
    const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    return (
      <FormulaireCoaching email="alex@demonstration.test" experienceConnue={null} envoyeeLe={null} demande={null}
        courses={(await coursesDeDemonstration(jour)).filter((c) => c.date >= jour && c.etat !== 'paspris')
          .map((c) => ({ id: c.cle, nom: c.nom, resume: jourCourt(c.date) }))} />
    );
  }
  if (acces.cas === 'visiteur' || !acces.compteId) redirect('/app/me-connecter?suite=/app/coaching');
  const supabase = await clientServeur();
  const courses: CourseDuCompte[] = (await coursesPourCoaching(acces.compteId)).map((c) => ({
    id: c.id, nom: c.nom,
    resume: [c.date ? jourCourt(c.date) : null, c.distance_km != null ? `${c.distance_km.toLocaleString('fr-FR')} km` : null,
      c.dplus_m != null ? `${c.dplus_m.toLocaleString('fr-FR')} m D+` : null].filter(Boolean).join(' · '),
  }));
  const { data: d } = await supabase.from('demandes_coaching').select('reponses, sante, consentement_sante_le, telephone, moments, envoyee_le, statut')
    .eq('compte_id', acces.compteId).maybeSingle();
  return (
        <FormulaireCoaching
          email={acces.email}
          experienceConnue={null}
          courses={courses}
          envoyeeLe={d ? String(d.envoyee_le) : null}
          demande={d ? {
            reponses: reponsesSures(d.reponses), sante: d.sante ?? null, consentementSante: Boolean(d.consentement_sante_le),
            telephone: String(d.telephone ?? ''), moments: Array.isArray(d.moments) ? d.moments.filter((m: unknown): m is string => typeof m === 'string') : [],
          } : null} />
  );
}
