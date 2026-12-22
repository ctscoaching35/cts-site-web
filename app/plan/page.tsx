import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QuestionnairePlan from '@/components/plan/QuestionnairePlan';
import { gratuitOuvert } from '@/lib/app/gratuit';
import { coachConnecte } from '@/lib/app/nolio';
import { planOuvert } from '@/lib/planAcces';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Ton plan d’entraînement trail — CTS Coaching',
  description: 'Un plan trail construit sur ta course, ton point de départ, ton terrain et tes jours.',
  robots: { index: false, follow: false },
};

export default async function PagePlan({ searchParams }: { searchParams: Promise<{ depuis?: string }> }) {
  // Arrivé depuis l’app (coach, 22/12/2026) : les retours y restent.
  const depuisApp = (await searchParams).depuis === 'app';
  if (!(await planOuvert())) notFound();
  // « Le coaching CTS » (690) : la page de l'app quand un visiteur peut l'ouvrir, sinon l'offre du site.
  const lienCoaching = (await gratuitOuvert()) ? '/app/le-coaching' : '/#offre';
  // Le coach connecté peut simuler l'achat, sans paiement (décision coach du 24/10/2026).
  const simulation = Boolean(await coachConnecte().catch(() => null));
  return <QuestionnairePlan lienCoaching={lienCoaching} simulation={simulation} depuisApp={depuisApp} />;
}
