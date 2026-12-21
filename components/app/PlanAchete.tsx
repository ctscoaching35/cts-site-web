import FicheDeMaCourse from '@/components/app/FicheDeMaCourse';
import RappelVerification from '@/components/app/RappelVerification';
import TonPlan from '@/components/plan/TonPlan';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { Carte } from '@/components/app/habillage/Briques';
import { lireAcces } from '@/lib/app/acces';
import { ficheDuPlanOuverte } from '@/lib/app/ficheDuPlanPur';
import { aujourdhuiIso } from '@/lib/app/plan';
import type { PlanAchete as Ligne } from '@/lib/app/planVenduCompte';
import { semaineAMontrer, verificationOuverte } from '@/lib/app/planVenduDonnees';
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
  const semaine = semaineAMontrer(vue.debut, vue.semaines.length, aujourdhuiIso(), vue.course.date);
  // Jusqu'à l'écriture : ses réponses, et de quoi les modifier (444). Arrêtée et remboursée : le dire (texte de l'accueil, validé).
  const note = vendu.arretee_le ? (
    <Carte titre="Ta préparation est arrêtée">
      <p className="text-t-detail text-gris leading-relaxed">Elle a été arrêtée après ton remboursement : plus rien ne s’écrit dans ton Nolio. Ton compte Nolio et les séances déjà passées restent à toi.</p>
    </Carte>
  ) : verificationOuverte(plan.donnees, aujourdhuiIso()) ? <RappelVerification plan={plan} avecReponses /> : null;
  // La fiche de sa course (18/12/2026) : pour l'acheteur, qui garde l'app gratuite entière, tant que sa préparation court.
  const fiche = ficheDuPlanOuverte(plan, aujourdhuiIso()) && (await lireAcces()).cas === 'gratuit' ? <FicheDeMaCourse planId={plan.id} /> : null;
  return <TonPlan plan={vue} enCours={semaine ? { semaine } : null} tete={note} fiche={fiche} />;
}
