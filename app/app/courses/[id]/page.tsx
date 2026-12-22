import type { Metadata } from 'next';
import { prixLePlusBas } from '@/lib/app/prix';
import { fichesSelonLaDuree } from '@/lib/app/fichesSelonDuree';
import { notFound, redirect } from 'next/navigation';
import { AllerPlusLoin } from '@/components/app/AllerPlusLoin';
import { BoutonPartager, EffacerStrategie, SupprimerDossier } from '@/components/app/courses/ActionsDossier';
import DossierCourse from '@/components/app/courses/DossierCourse';
import ModifierFiche from '@/components/app/courses/ModifierFiche';
import VersLaCourse from '@/components/app/courses/VersLaCourse';
import { coursesDeDemonstration } from '@/lib/app/demonstrationSaison';
import { pageDeLaFiche } from '@/lib/app/modulesFiche';
import { saisonDuCompteOuvert } from '@/lib/app/saisonDonnees';
import { profilDuCompteGratuit } from '@/lib/app/donneesGratuit';
import { ficheAvecSesReperes } from '@/lib/app/ficheAJour';
import { DossierVisiteur } from '@/components/app/courses/Visiteur';
import { Carte } from '@/components/app/Ui';
import { pageCourses, titreCourses } from '@/lib/app/accesCourses';
import { effacerStrategieDossier, supprimerDossier } from '@/lib/app/actionsCourses';
import { ID_VISITEUR, modeleCarte, parametresNutrition } from '@/lib/app/courseLibre';
import { dossierDuCompte } from '@/lib/app/dossiersGratuit';
import { SANS_PLAN_APRES_FICHE } from '@/lib/app/propositions';
import { planOuvert } from '@/lib/planAcces';
import { aUnPlanAchete } from '@/lib/app/planVenduCompte';
import { fichesDeCourse } from '@/lib/app/fichesDeCourse';
import { ID_DEMONSTRATION, ficheDeDemonstration } from '@/lib/app/demonstrationFiche';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { supabaseConfigure } from '@/lib/app/supabase';

export async function generateMetadata(): Promise<Metadata> {
  return titreCourses('Ton dossier de course');
}
export const dynamic = 'force-dynamic';

// Depuis le 21/12/2026, la fiche d'une course du calendrier se lit sur la page de sa course : cette adresse y mène (les liens
// gardés ou partagés tiennent, ancre comprise). Elle reste la page de la fiche pour le visiteur, pour qui est passé à l'app
// payante, et pour un dossier sans date, qui n'a pas de course au calendrier.
// Le dossier d'une course. « ici » : celui du visiteur, qui tient dans son onglet. Un identifiant : celui d'un dossier gardé par le
// compte, lisible (et supprimable) aussi pour qui est passé à l'app payante ; modifiable (sa stratégie) pour le compte gratuit seulement.
export default async function DossierDeCourse({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const fiches = fichesDeCourse();
  // La démonstration (développement seulement) : une fiche inventée, sans moteur ni base.
  if (id === ID_DEMONSTRATION && !supabaseConfigure() && demonstrationOuverte()) {
    const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    const versDemo = pageDeLaFiche(await coursesDeDemonstration(jour), id, '/app/courses?compte=1');
    if (versDemo) return <VersLaCourse adresse={versDemo} />;
    const demo = await ficheDeDemonstration();
    if (demo) {
      return (
        <DossierCourse dossier={demo} fiches={fiches.filter((f) => f.slug !== 'ultra')} fiche={(slug) => `/app/bibliotheque/${slug}`}
          nutritionHref={`/app/courses/${ID_DEMONSTRATION}/nutrition`} profilHref="/app/profil?compte=1"
          partager={<BoutonPartager modele={modeleCarte(demo.reponse)} />}
          avant={<ModifierFiche dossier={demo} profil={null} profilHref="/app/profil?compte=1" nutritionHref={`/app/courses/${ID_DEMONSTRATION}/nutrition`} demonstration />}
          retour={{ href: '/app/courses?compte=1', libelle: 'Tes courses' }}
          pied={<AllerPlusLoin planOuvert={await planOuvert()} prixDes={await prixLePlusBas()} sansPlan={SANS_PLAN_APRES_FICHE} />} />
      );
    }
  }
  const { acces, genre } = await pageCourses();
  if (id === ID_VISITEUR) {
    if (genre !== 'visiteur') redirect('/app/courses');
    return <DossierVisiteur fiches={fiches} planOuvert={await planOuvert()} prixDes={await prixLePlusBas()} />;
  }
  if (genre === 'visiteur') redirect('/app/courses');
  const garde = await dossierDuCompte(acces.compteId ?? '', id);
  if (!garde) notFound();
  const modifiable = genre === 'gratuit';
  if (modifiable) {
    const vers = pageDeLaFiche((await saisonDuCompteOuvert(acces, searchParams)).courses, id);
    if (vers) return <VersLaCourse adresse={vers} />;
  }
  // Ses repères du moment s'y reportent d'abord ; puis de quoi la modifier.
  const dossier = modifiable ? await ficheAvecSesReperes(acces.compteId!, id, garde) : garde;
  const profil = modifiable ? await profilDuCompteGratuit(acces.compteId!) : null;
  const plans = await planOuvert();
  const ultra = dossier.reponse.effort_jour_j.duree_h > 8;
  return (
        <DossierCourse dossier={dossier} fiches={fichesSelonLaDuree(fiches, dossier.reponse.effort_jour_j.duree_h, ultra)} fiche={(slug) => `/app/bibliotheque/${slug}`}
          nutritionHref={modifiable ? `/app/courses/${id}/nutrition`
            : `/app/calculateurs/calculateur-nutrition?${new URLSearchParams(parametresNutrition(dossier.reponse, dossier.strategie, false)).toString()}`} profilHref={modifiable ? '/app/profil?test=1' : null}
          partager={<BoutonPartager modele={modeleCarte(dossier.reponse)} />}
          avant={modifiable ? <ModifierFiche dossier={dossier} profil={profil ? { tests: profil.tests, avecFc: profil.consentementFc } : null}
            profilHref="/app/profil?test=1" nutritionHref={`/app/courses/${id}/nutrition`} /> : null}
          effacerStrategie={modifiable ? <EffacerStrategie action={effacerStrategieDossier.bind(null, id)} /> : null}
          pied={(
            <>
              {modifiable && !acces.coache && !(await aUnPlanAchete()) && <AllerPlusLoin planOuvert={plans} prixDes={await prixLePlusBas()} sansPlan={SANS_PLAN_APRES_FICHE} />}
              {genre === 'ancien' && (
                <Carte>
                  <p className="text-t-detail text-gris leading-relaxed">Ce dossier vient de l’app gratuite : il reste lisible ici.</p>
                </Carte>
              )}
              <SupprimerDossier apres="/app/courses" action={supprimerDossier.bind(null, id)} />
            </>
          )} />
  );
}
