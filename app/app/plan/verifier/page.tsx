import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import QuestionnairePlan from '@/components/plan/QuestionnairePlan';
import { aujourdhuiIso } from '@/lib/app/plan';
import { planAcheteDuCompte } from '@/lib/app/planVenduCompte';
import { verificationOuverte } from '@/lib/app/planVenduDonnees';

export const metadata: Metadata = { title: 'Tes réponses' };
export const dynamic = 'force-dynamic';

// Son questionnaire d'achat pré-rempli, de l'achat à l'écriture du plan (444). Fermé (ou pas à lui) : l'onglet « Plan ».
export default async function Verifier({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan: id = '' } = await searchParams;
  const plan = id ? await planAcheteDuCompte(id) : null;
  if (!plan || !verificationOuverte(plan.donnees, aujourdhuiIso())) redirect('/app/plan');
  return (
    <QuestionnairePlan lienCoaching="/app/le-coaching"
      verification={{ planId: plan.id, reponses: plan.donnees.vendu.reponses_validees ?? plan.intake, ecrireLe: plan.donnees.vendu.ecrire_le }} />
  );
}
