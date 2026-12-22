import type { Metadata } from 'next';
import { prixLePlusBas } from '@/lib/app/prix';
import { notFound, redirect } from 'next/navigation';
import CoursesPayant from '@/components/app/courses/CoursesPayant';
import CalendrierSaison, { type FicheDuPlanBatie } from '@/components/app/saison/CalendrierSaison';
import {
  CoteDuPlan, ficheDeLObjectif, ficheDePreparation, SaFicheDuPlan, SANS_TRACE_DE_PREPARATION, SansTraceDeLObjectif,
} from '@/components/app/courses/DossierObjectif';
import { effacerStrategie } from '@/lib/app/actionsStrategie';
import { demandeDuPlan } from '@/lib/app/coursePlan';
import { calculateurDeLaCourse, fichesDePreparationDuPlan, niveauEtStrategies, placeDeLObjectif } from '@/lib/app/fichesDuPlan';
import { COURSE_OBJECTIF } from '@/lib/app/strategie';
import type { Course } from '@/lib/app/saison';
import type { DonneesTableau } from '@/lib/app/tableauDuPlan';
import EnTeteApp, { Demonstration } from '@/components/app/EnTeteApp';
import { Bandeau, CoinGratuit, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import s from '@/components/app/habillage/habillage.module.css';
import { ListeVisiteur } from '@/components/app/courses/Visiteur';
import { BlocCalendrier } from '@/components/app/courses/PresentationCourses';
import { comptePayant, genreCourses, titreCourses } from '@/lib/app/accesCourses';
import { lireAcces } from '@/lib/app/acces';
import { contexte, initiales, lien, type Contexte, type Recherche } from '@/lib/app/contexte';
import { coursesDeDemonstration } from '@/lib/app/demonstrationSaison';
import { ID_DEMONSTRATION } from '@/lib/app/demonstrationFiche';
import { profilDuCompteGratuit } from '@/lib/app/donneesGratuit';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { saisonDuCoache, saisonDuCompte } from '@/lib/app/saisonDonnees';
import { supabaseConfigure } from '@/lib/app/supabase';
import { planOuvert } from '@/lib/planAcces';
import { datesDesFiches } from '@/lib/app/demonstration';
import { dossiersDuCompte } from '@/lib/app/dossiersGratuit';
import { donneesTableau, fichesDePreparation } from '@/lib/app/tableauDuPlan';
import { AllerPlusLoin } from '@/components/app/AllerPlusLoin';
import { fichesDeCourse } from '@/lib/app/fichesDeCourse';
import { aUnPlanAchete } from '@/lib/app/planVenduCompte';
import { SANS_PLAN_APRES_FICHE } from '@/lib/app/propositions';

// Le titre seulement quand la page est ouverte pour cette visite : en mode « coupe », elle est introuvable et son titre ne
// transparaît pas.
export async function generateMetadata(): Promise<Metadata> {
  return titreCourses('Courses');
}
export const dynamic = 'force-dynamic';

// Les fiches des courses de son coaching (son objectif, ses courses de préparation), bâties avec les données du plan dans la
// trame de la page d'une course (21/12/2026) : la page de la course, dans son calendrier, les montre sur place. La clé :
// l'adresse de la fiche (celle de /app/plan/course, qui montre la même chose). Une lecture qui échoue : la course garde son
// lien vers cette adresse.
async function fichesDuCoaching(ctx: Contexte, d: DonneesTableau, courses: Course[]): Promise<Record<string, FicheDuPlanBatie>> {
  const adresses = courses.filter((c) => c.source === 'coach' && c.fiche?.startsWith('/app/plan/course')).map((c) => c.fiche!);
  if (adresses.length === 0 || ctx.sansObjectif || ctx.plan.fond) return {};
  try {
    const baties: Record<string, FicheDuPlanBatie> = {};
    const { niveau, strategies } = await niveauEtStrategies(ctx);
    const objectif = lien('/app/plan/course', ctx);
    if (adresses.includes(objectif)) {
      const fiche = ficheDeLObjectif(ctx.plan, ctx.jour);
      const strategie = strategies[COURSE_OBJECTIF] ?? null;
      baties[objectif] = {
        fiche: <SaFicheDuPlan ctx={ctx} fiche={fiche} sansTrace={<SansTraceDeLObjectif planId={ctx.cle} />} completer={false}
          demande={demandeDuPlan(ctx.plan, niveau, ctx.jour)} plan={ctx.plan} strategie={strategie}
          calculateur={calculateurDeLaCourse(ctx, ctx.plan.course.temps_cible, niveau, strategie, COURSE_OBJECTIF)}
          effacer={effacerStrategie.bind(null, ctx.cle, COURSE_OBJECTIF)} />,
        cote: <CoteDuPlan ctx={ctx} fiche={fiche} place={placeDeLObjectif(ctx, d)} preparation />,
      };
    }
    if (adresses.some((a) => a !== objectif)) {
      for (const [date, prep] of Object.entries(await fichesDePreparationDuPlan(ctx))) {
        const adresse = lien('/app/plan/course', ctx, { course: date });
        if (!adresses.includes(adresse)) continue;
        const fiche = ficheDePreparation(prep, date);
        const strategie = strategies[date] ?? null;
        baties[adresse] = {
          fiche: <SaFicheDuPlan ctx={ctx} fiche={fiche} sansTrace={SANS_TRACE_DE_PREPARATION} completer={false} demande={null} strategie={strategie}
            calculateur={calculateurDeLaCourse(ctx, prep.course.temps_cible, niveau, strategie, date)} effacer={effacerStrategie.bind(null, ctx.cle, date)} />,
          cote: <CoteDuPlan ctx={ctx} fiche={fiche} />,
        };
      }
    }
    return baties;
  } catch (e) {
    console.error('Fiches du coaching illisibles :', e instanceof Error ? e.message : e);
    return {};
  }
}

// Les courses. Lot 1 de l'app : « Ta saison », la ligne de saison, pour le compte gratuit et le coaché (components/app/saison/) ;
// le visiteur est invité à créer son compte, et garde le dossier de course de sa visite. L'onglet de l'acheteur d'un plan ne
// change pas (son objectif, ses courses de préparation, ses dossiers d'avant). Les pages payantes marchent en mode « coupe ».
export default async function Courses({ searchParams }: { searchParams: Recherche }) {
  const acces = await lireAcces();
  const genre = genreCourses(acces);
  // Un coaché, même quand l'app gratuite est ouverte pour lui, garde sa saison de coaché (07/12/2026) : ses objectifs s'y trouvent.
  if ((genre !== 'visiteur' && genre !== 'gratuit') || (genre === 'gratuit' && acces.coache && supabaseConfigure())) {
    // Qui n'a ni plan ni fiche de coaché : introuvable (un compte payant sans rien à lire va à son accueil, comme avant).
    if (!acces.coache && !(await comptePayant(acces))) {
      if (genre === 'ancien') redirect('/app');
      notFound();
    }
    const ctx = await contexte(searchParams, { sansObjectif: true });
    const d = await donneesTableau(ctx);
    // Le coaché : sa saison, même app gratuite coupée.
    if (ctx.coache) {
      const coche = (await searchParams).c;
      const saison = await saisonDuCoache(ctx, d, acces.mode);
      // L'app ouverte pour lui (08/12/2026, retour d'un coaché) : il crée ses fiches comme tout compte (trace GPX, temps visé, nutrition) ; son accueil l'y invitait sans qu'il le puisse.
      const peutCreer = genre === 'gratuit' && Boolean(acces.coache) && Boolean(acces.compteId);
      const gardee = peutCreer ? await profilDuCompteGratuit(acces.compteId!) : null;
      return (
        <>
          {ctx.demonstration && <Demonstration ctx={ctx} />}
          <CalendrierSaison courses={saison.courses} sansDate={saison.sansDate} disponible={saison.disponible} jour={ctx.jour} coache
            courseOuverte={typeof coche === 'string' ? coche : null}
            demonstration={ctx.demonstration} accueil={lien('/app', ctx)} compte={{ href: lien('/app/compte', ctx), initiales: initiales(ctx.plan.athlete.nom) }}
            creerDossier={peutCreer ? '/app/courses/nouvelle' : null} proposerObjectif={null} ajoutOuvert={(await searchParams).ajout === '1'}
            creationDeFiche={gardee ? { profil: { tests: gardee.tests, avecFc: gardee.consentementFc }, demonstration: null } : null}
            fiches={fichesDeCourse()} fichesDuPlan={await fichesDuCoaching(ctx, d, saison.courses)} />
        </>
      );
    }
    const prochaines = d.courses.filter((c) => c.date >= ctx.jour);
    const avecFiche = ctx.sansObjectif ? new Set<string>() : ctx.demonstration ? await datesDesFiches(ctx) : await fichesDePreparation(ctx.cle);
    // Les dossiers du gratuit dépendent du mode : en mode « coupe », rien de l'app gratuite ne se lit (AVEC_DOSSIERS).
    const dossiers = acces.mode !== 'coupe' && acces.compteId ? await dossiersDuCompte(acces.compteId) : [];
    return (
      <>
        <EnTeteApp ctx={ctx} />
        <CoursesPayant ctx={ctx} preparation={ctx.plan.fond ? [] : prochaines} avecFiche={avecFiche} dossiers={dossiers} />
      </>
    );
  }
  const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  // La démonstration (développement seulement) : ?compte=1 montre le calendrier d'un compte gratuit, rempli ; ?compte=vide,
  // celui d'un compte neuf. ?ajout=1 (depuis l'accueil) ouvre le panneau « Ajouter une course ».
  const demonstration = !supabaseConfigure() && demonstrationOuverte();
  const { compte, ajout, c } = await searchParams;
  const courseOuverte = typeof c === 'string' ? c : null;
  if (genre === 'visiteur' && !(demonstration && (compte === '1' || compte === 'vide'))) {
    return (
      <Page className={s.etroite}>
        <Bandeau droite={<CoinGratuit cas="visiteur" />}>
          <Titre surtitre="Tes courses" titre="Ta saison, course par course" >
            <p>Ton calendrier, et la fiche de chaque course.</p>
          </Titre>
        </Bandeau>
        <Corps>
          {/* Revu avec le coach le 05/12/2026 : deux blocs, trois lignes, une image, un bouton ; le compte au moment d'enregistrer. */}
          <BlocCalendrier jour={jour} />
          <ListeVisiteur planOuvert={await planOuvert()} prixDes={await prixLePlusBas()} />
        </Corps>
      </Page>
    );
  }
  const saison = demonstration ? { courses: compte === 'vide' ? [] : await coursesDeDemonstration(jour), sansDate: [], disponible: true }
    : await saisonDuCompte(acces.compteId ?? '', true);
  // Pour créer la fiche sur la page d'une course : les repères que le compte a gardés (la FC seulement avec son accord).
  const garde = !demonstration && acces.compteId ? await profilDuCompteGratuit(acces.compteId) : null;
  const creationDeFiche = { profil: garde ? { tests: garde.tests, avecFc: garde.consentementFc } : null,
    demonstration: demonstration ? `/app/courses/${ID_DEMONSTRATION}` : null };
  return (
    <CalendrierSaison courses={saison.courses} sansDate={saison.sansDate} disponible={saison.disponible} jour={jour} coache={false}
      courseOuverte={courseOuverte} creationDeFiche={creationDeFiche} fiches={fichesDeCourse()}
      // Sous une fiche dépliée, comme sur l'ancienne page de la fiche : la suite proposée à qui n'a ni coaching ni plan.
      apresFiche={!acces.coache && !(demonstration ? false : await aUnPlanAchete())
        ? <AllerPlusLoin planOuvert={await planOuvert()} prixDes={await prixLePlusBas()} sansPlan={SANS_PLAN_APRES_FICHE} /> : null}
      demonstration={demonstration} accueil={demonstration ? `/app?compte=${compte}` : '/app'} ajoutOuvert={ajout === '1'}
      compte={{ href: '/app/compte', initiales: (acces.email ?? '').trim().charAt(0).toUpperCase() || 'CTS' }}
      creerDossier="/app/courses/nouvelle" proposerObjectif={null} />
  );
}
