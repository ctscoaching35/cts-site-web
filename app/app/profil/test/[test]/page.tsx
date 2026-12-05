import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import ProfilGratuit from '@/components/app/ProfilGratuit';
import { estGratuit, lireAcces } from '@/lib/app/acces';
import { profilDuCompteGratuit } from '@/lib/app/donneesGratuit';
import { pageDuTest } from '@/lib/app/pagesDesTests';
import { planOuvert } from '@/lib/planAcces';

export const metadata: Metadata = { title: 'Ton test de terrain' };

// Une page par test de l'app gratuite (retouche du coach du 05/12/2026) : 01 la vitesse critique, 02 le test de la parole,
// 03 ta FC au seuil 2. Le détail vient des fiches validées (lib/app/pagesDesTests.ts) ; la saisie du résultat est en bas.
// Hors de l'app gratuite (acheteur, coaché), les tests se saisissent sur « Ton profil ».
export default async function PageDuTest({ params }: { params: Promise<{ test: string }> }) {
  const { test } = await params;
  const page = pageDuTest(test);
  if (!page) notFound();
  const acces = await lireAcces();
  if (!estGratuit(acces)) redirect('/app/profil');
  const gardee = acces.cas === 'gratuit' && acces.compteId ? await profilDuCompteGratuit(acces.compteId) : null;
  return (
    <ProfilGratuit compte={acces.cas === 'gratuit'} gardee={gardee ? { tests: gardee.tests } : null} email={acces.email}
      consentementDonne={Boolean(gardee?.consentementFc)} ouvrirTest={false} planOuvert={await planOuvert()} test={page.slug} />
  );
}
