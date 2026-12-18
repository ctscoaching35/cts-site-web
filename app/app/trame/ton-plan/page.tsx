import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Carte } from '@/components/app/habillage/Briques';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import FicheDeMaCourse from '@/components/app/FicheDeMaCourse';
import ApercuTonPlan from '@/components/plan/ApercuTonPlan';
import FriseDuPlan from '@/components/plan/FriseDuPlan';
import TonPlan, { ReperesDeTravail } from '@/components/plan/TonPlan';
import court from '@/lib/app/tonPlanExemple/trail-court.json';
import long from '@/lib/app/tonPlanExemple/trail-long.json';
import { ID_DEMONSTRATION } from '@/lib/app/demonstrationFiche';
import { lireTonPlan } from '@/lib/tonPlan';

export const metadata: Metadata = { title: 'Ton plan (page de travail)' };

// La page « Ton plan » (décision 679 du coach) sur deux réponses du vrai moteur à des coureurs INVENTÉS
// (lib/app/tonPlanExemple/, POST /v1/plan-vendu/resume, moteur strate 7) : aucune base, aucun réseau, aucune donnée réelle.
// ?etat=avant (avant l'achat ; le prix est celui que ce moteur donnait pour 4 mois), ?etat=app (dans l'app, semaine 6),
// ?etat=long (la frise seule, sur 24 semaines). Page de travail : développement seulement (404 en production).
const ADRESSE = '/app/trame/ton-plan';
const ETATS = [['avant', 'Avant l’achat'], ['app', 'Dans l’app, semaine 6'], ['long', 'La frise sur 24 semaines']] as const;

function Etats({ etat }: { etat: string }) {
  return (
    <nav aria-label="Les états de la page">
      {ETATS.map(([cle, nom]) => <Link key={cle} href={`${ADRESSE}?etat=${cle}`} aria-current={etat === cle ? 'page' : undefined}>{nom}</Link>)}
    </nav>
  );
}

export default async function PageTonPlanDeTravail({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound();
  const { etat: demande } = await searchParams;
  const etat = demande === 'app' || demande === 'long' ? demande : 'avant';
  const retour = { href: '/app/trame', libelle: 'La trame' };
  const plan = lireTonPlan((etat === 'long' ? long : court).resume.ton_plan);
  if (!plan) notFound();
  const reperes = <ReperesDeTravail><b>Page de travail, coureur inventé.</b><Etats etat={etat} /></ReperesDeTravail>;
  if (etat === 'long') {
    return (
      <Page>
        <Bandeau sousCarte retour={retour}>
          <Titre surtitre="Page de travail, coureur inventé" titre="La frise sur un plan long" />
        </Bandeau>
        <Corps monte>
          <Carte surtitre={`${plan.course.format}, ${plan.semaines.length} semaines`} titre="Ta préparation">
            <FriseDuPlan plan={plan} />
          </Carte>
          <Carte surtitre="Le même plan, semaine 14">
            <FriseDuPlan plan={plan} enCours={14} />
          </Carte>
          {reperes}
        </Corps>
      </Page>
    );
  }
  if (etat === 'avant') {
    return <ApercuTonPlan plan={plan} formule="Trail Court — 4 mois" prixEur={79}>{reperes}</ApercuTonPlan>;
  }
  return <TonPlan plan={plan} enCours={{ semaine: 6 }} retour={retour}
    fiche={<FicheDeMaCourse planId="" demonstration={`/app/courses/${ID_DEMONSTRATION}`} />}>{reperes}</TonPlan>;
}
