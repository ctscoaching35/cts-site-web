import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Carte } from '@/components/app/habillage/Briques';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import FriseDuPlan from '@/components/plan/FriseDuPlan';
import TonPlan, { ReperesDeTravail } from '@/components/plan/TonPlan';
import { motsDeLaSemaine } from '@/lib/app/motsDeLaSemaine';
import { FAMILLES_DU_PLAN_A, PLAN_A, PLAN_B, VIVRE_TON_PLAN } from '@/lib/app/tonPlanFictif';

export const metadata: Metadata = { title: 'Ton plan (maquette)' };

// La maquette de la page « Ton plan » (décision 679 du coach, 17/12/2026), sur deux plans INVENTÉS (lib/app/tonPlanFictif.ts) : aucune
// base, aucun réseau, aucune donnée réelle. Deux états : ?etat=avant (avant l'achat, à la place de l'aperçu) et ?etat=app (dans
// l'app, semaine 6 en cours, du 15 au 21 mars 2027). ?etat=long : la frise seule, sur un plan de 24 semaines.
// Page de travail : développement seulement (404 en production), comme /app/trame/course.
const ADRESSE = '/app/trame/ton-plan';
const ETATS = [['avant', 'Avant l’achat'], ['app', 'Dans l’app, semaine 6'], ['long', 'La frise sur 24 semaines']] as const;

function Etats({ etat }: { etat: string }) {
  return (
    <nav aria-label="Les états de la maquette">
      {ETATS.map(([cle, nom]) => <Link key={cle} href={`${ADRESSE}?etat=${cle}`} aria-current={etat === cle ? 'page' : undefined}>{nom}</Link>)}
    </nav>
  );
}

export default async function PageTonPlanMaquette({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound();
  const { etat: demande } = await searchParams;
  const etat = demande === 'app' || demande === 'long' ? demande : 'avant';
  const retour = { href: '/app/trame', libelle: 'La trame' };
  if (etat === 'long') {
    return (
      <Page>
        <Bandeau sousCarte retour={retour}>
          <Titre surtitre="Maquette, plan inventé" titre="La frise sur un plan long" />
        </Bandeau>
        <Corps monte>
          <Carte surtitre={`${PLAN_B.course.format}, ${PLAN_B.semaines.length} semaines`} titre="Quatre étapes jusqu’à ta course">
            <FriseDuPlan plan={PLAN_B} />
          </Carte>
          <Carte surtitre="Le même plan, semaine 14">
            <FriseDuPlan plan={PLAN_B} enCours={14} />
          </Carte>
          <ReperesDeTravail><b>Page de travail, plan inventé.</b><Etats etat={etat} /></ReperesDeTravail>
        </Corps>
      </Page>
    );
  }
  return (
    <TonPlan plan={PLAN_A} enCours={etat === 'app' ? { semaine: 6 } : null} regles={VIVRE_TON_PLAN} mots={motsDeLaSemaine(FAMILLES_DU_PLAN_A)} retour={retour}>
      <ReperesDeTravail>
        <b>Page de travail, plan inventé.</b>
        {etat === 'avant' && <span>Avant l’achat, la page se termine ici par ce qui existe déjà, sans changement : la formule, le prix, le bouton de paiement et le retour au récapitulatif.</span>}
        <Etats etat={etat} />
      </ReperesDeTravail>
    </TonPlan>
  );
}
