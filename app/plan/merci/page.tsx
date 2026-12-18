import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Carte } from '@/components/app/habillage/Briques';
import FinalisationAchat, { CadreAchat } from '@/components/plan/FinalisationAchat';
import { supabaseConfigure } from '@/lib/app/supabase';
import { planOuvert } from '@/lib/planAcces';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Merci pour ton achat — CTS Coaching',
  robots: { index: false, follow: false },
};

// Avec les comptes (Supabase configuré), le plan se range dans le compte et l'app s'ouvre. Sans eux (une démonstration
// locale), rien ne se range : l'ancienne page du PDF, qui appelait le moteur depuis le navigateur, est retirée (A-44,
// audits du 05/11/2026).
export default async function PageMerci({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  if (!(await planOuvert())) notFound();
  const { session_id: sessionId = '' } = await searchParams;
  if (supabaseConfigure()) return <FinalisationAchat sessionId={sessionId} />;
  return (
    <CadreAchat>
      <Carte><p className="text-t-texte text-gris leading-relaxed">Démonstration sans comptes : le plan ne se range pas ici.</p></Carte>
    </CadreAchat>
  );
}
