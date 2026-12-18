import TonPlan from '@/components/plan/TonPlan';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { Carte } from '@/components/app/habillage/Briques';
import { aujourdhuiIso } from '@/lib/app/plan';
import type { PlanAchete as Ligne } from '@/lib/app/planVenduCompte';
import { semaineEnCours } from '@/lib/app/planVenduDonnees';
import { resumeDuPlanVendu } from '@/lib/app/planVenduMoteur';
import { lireTonPlan } from '@/lib/tonPlan';

// La page « Ton plan » de l'acheteur (687) : les données gardées à l'achat, ou à l'écriture. Sans elles (le moteur ne
// répondait pas à l'achat), elles se redemandent au moteur avec ses réponses et la date d'achat.
export default async function PlanAchete({ plan }: { plan: Ligne }) {
  const { vendu } = plan.donnees;
  const brut = vendu.ton_plan ?? await resumeDuPlanVendu(plan.intake, vendu.date_achat)
    .then((r) => ('tonPlan' in r ? r.tonPlan : null)).catch(() => null);
  const vue = lireTonPlan(brut);
  if (!vue) {
    return (
      <Page>
        <Bandeau><Titre surtitre="Mon plan" titre={plan.donnees.course.nom} /></Bandeau>
        <Corps><Carte><p>Ta page se prépare : reviens dans quelques minutes.</p></Carte></Corps>
      </Page>
    );
  }
  const semaine = semaineEnCours(vue.debut, vue.semaines.length, aujourdhuiIso());
  return <TonPlan plan={vue} enCours={semaine ? { semaine } : null} />;
}
